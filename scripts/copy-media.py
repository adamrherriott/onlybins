#!/usr/bin/env python3
"""Copy OnlyBins media from Supabase S3 to private Cloudflare R2.

Supply SUPABASE_S3_ENDPOINT, SUPABASE_S3_REGION, SUPABASE_S3_ACCESS_KEY_ID,
SUPABASE_S3_SECRET_ACCESS_KEY, R2_S3_ENDPOINT, R2_S3_ACCESS_KEY_ID and
R2_S3_SECRET_ACCESS_KEY through the process environment. The R2 endpoint must
be the EU endpoint. Install boto3 in a virtual environment before running.
"""
import argparse
import hashlib
import io
import os
import re
import tempfile

BUCKETS = ("bin-images", "avatars")


def make_client(prefix, endpoint, region, *, maintenance=False):
    import boto3
    from botocore.config import Config

    return boto3.client(
        "s3",
        endpoint_url=endpoint,
        region_name=region,
        aws_access_key_id=os.environ[f"{prefix}_S3_ACCESS_KEY_ID"],
        aws_secret_access_key=os.environ[f"{prefix}_S3_SECRET_ACCESS_KEY"],
        config=Config(
            s3={"addressing_style": "path"},
            retries={"mode": "standard", "max_attempts": 1 if maintenance else 5},
            connect_timeout=2 if maintenance else 60,
            read_timeout=4 if maintenance else 60,
        ),
    )


def inventory(client, bucket):
    pages = client.get_paginator("list_objects_v2").paginate(Bucket=bucket)
    return {
        item["Key"]: (item["Size"], item["ETag"], item["LastModified"])
        for page in pages
        for item in page.get("Contents", [])
    }


def digest_body(body, target=None):
    digest = hashlib.sha256()
    try:
        while chunk := body.read(1024 * 1024):
            digest.update(chunk)
            if target is not None:
                target.write(chunk)
    finally:
        body.close()
    return digest.hexdigest()


def thumbnail_bytes(key, source_file):
    from PIL import Image, ImageOps

    source_file.seek(0)
    with Image.open(source_file) as image:
        if image.width * image.height > 16_000_000:
            raise ValueError(f"Image too large for thumbnail: {key}")
        image.draft("RGB", (320, 320))
        corrected = ImageOps.exif_transpose(image)
        corrected.thumbnail((320, 320), Image.Resampling.LANCZOS)
        rgba = corrected.convert("RGBA")
        background = Image.new("RGB", rgba.size, "white")
        background.paste(rgba, mask=rgba.getchannel("A"))
        output = io.BytesIO()
        background.save(output, format="JPEG", quality=80, optimize=True)
        return output.getvalue()


def write_thumbnail(destination, bucket, key, source_file):
    store_thumbnail(destination, bucket, key, thumbnail_bytes(key, source_file))


def store_thumbnail(destination, bucket, key, body):
    destination_key = f"bin-thumbnails/{key}"
    try:
        destination.put_object(
            Bucket=bucket, Key=destination_key, Body=body,
            ContentType="image/jpeg", IfNoneMatch="*",
        )
    except destination.exceptions.ClientError as error:
        if error.response["ResponseMetadata"]["HTTPStatusCode"] != 412:
            raise

    stored = destination.get_object(Bucket=bucket, Key=destination_key)
    digest = digest_body(stored["Body"])
    if stored.get("ContentType") != "image/jpeg" or digest != hashlib.sha256(body).hexdigest():
        raise RuntimeError(f"Thumbnail verification failed for {destination_key}.")


def copy_and_verify(source, destination, source_bucket, destination_bucket, key, etag, exists, thumbnails=False):
    response = source.get_object(Bucket=source_bucket, Key=key, IfMatch=etag)
    destination_key = f"{source_bucket}/{key}"
    with tempfile.TemporaryFile() as file:
        source_digest = digest_body(response["Body"], file)
        source_type = response.get("ContentType", "application/octet-stream")
        if not exists:
            file.seek(0)
            destination.put_object(
                Bucket=destination_bucket,
                Key=destination_key,
                Body=file,
                ContentLength=response["ContentLength"],
                ContentType=source_type,
                IfNoneMatch="*",
            )
        copied = destination.get_object(Bucket=destination_bucket, Key=destination_key)
        destination_digest = digest_body(copied["Body"])
        if (copied["ContentLength"] != response["ContentLength"]
                or copied.get("ContentType") != source_type
                or destination_digest != source_digest):
            raise RuntimeError(f"Destination differs for {destination_key}; investigate before retrying.")
        if thumbnails and source_bucket == "bin-images":
            write_thumbnail(destination, destination_bucket, key, file)


def migrate(source, destination, bucket, copy, thumbnails=False):
    original = {name: inventory(source, name) for name in BUCKETS}
    dest_keys = inventory(destination, bucket)
    for source_bucket, objects in original.items():
        prefix = f"{source_bucket}/"
        missing = sum(prefix + key not in dest_keys for key in objects)
        extra = sum(key.startswith(prefix) and key[len(prefix):] not in objects for key in dest_keys)
        print(f"{source_bucket}: {len(objects)} source objects, "
              f"{sum(item[0] for item in objects.values())} bytes, "
              f"{missing} missing from R2, {extra} extra R2 objects")
        if copy:
            for key, (_, etag, _) in objects.items():
                copy_and_verify(
                    source, destination, source_bucket, bucket, key, etag,
                    prefix + key in dest_keys, thumbnails,
                )
    if copy:
        current = {name: inventory(source, name) for name in BUCKETS}
        if current != original:
            raise RuntimeError("Source changed during the copy. Reconcile changes before cutover.")
        print("All source objects verified by size, content type and SHA-256. "
              "Any extra R2 objects still require reconciliation before cutover.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bucket", required=True, help="Private destination bucket in the EU jurisdiction")
    parser.add_argument("--copy", action="store_true", help="Copy and verify. Default is inventory only.")
    parser.add_argument('--thumbnails', action='store_true', help='Generate and verify 320px JPEG thumbnails with Pillow.')
    args = parser.parse_args()
    if args.thumbnails and not args.copy:
        parser.error('--thumbnails requires --copy.')
    source_endpoint = os.environ["SUPABASE_S3_ENDPOINT"]
    destination_endpoint = os.environ["R2_S3_ENDPOINT"]
    if not re.fullmatch(r"https://[a-z0-9]+\.supabase\.co/storage/v1/s3/?", source_endpoint):
        parser.error("Use the project's HTTPS Supabase S3 endpoint.")
    if not re.fullmatch(r"https://[a-f0-9]{32}\.eu\.r2\.cloudflarestorage\.com/?", destination_endpoint):
        parser.error("Use the account's EU R2 S3 endpoint.")
    source = make_client("SUPABASE", source_endpoint, os.environ["SUPABASE_S3_REGION"])
    destination = make_client("R2", destination_endpoint, "auto")
    migrate(source, destination, args.bucket, args.copy, args.thumbnails)


if __name__ == "__main__":
    main()
