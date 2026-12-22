"""OnlyBins approved photo inventory. Dry run by default.

Use Pillow, psycopg 3 and boto3 locally. Supply R2 credentials as for copy-media.py.
Use ONLYBINS_DATABASE_URL for a direct TLS or Supabase pooler connection.
The caller must be authorised for the chosen environment. Never run in the Worker.
"""
import argparse
import io
import os
import re
import runpy
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageOps

media = runpy.run_path(str(Path(__file__).with_name("copy-media.py")))
projects = {"preview": "kblmoatoltkyqwkbhryp", "production": "hzlfivmhavnaglxtnzcp"}


def missing_thumbnail(r2, bucket, path):
    try:
        r2.head_object(Bucket=bucket, Key="bin-thumbnails/" + path)
        return False
    except r2.exceptions.ClientError as exc:
        if exc.response["ResponseMetadata"]["HTTPStatusCode"] != 404:
            raise
        return True


def process_batch(conn, r2, bucket, rows, *, limit, missing_only, apply):
    scanned, processed, failures = 0, 0, 0
    last_id = None
    for uid, path, stamp, width, height in rows:
        if processed >= limit:
            break
        scanned += 1
        last_id = uid
        try:
            missing = missing_thumbnail(r2, bucket, path)
            if missing_only and not missing and width is not None and height is not None:
                continue
            processed += 1
            obj = r2.get_object(Bucket=bucket, Key="bin-images/" + path)
            with obj["Body"] as stream:
                if obj["ContentLength"] > 10 * 1024 * 1024:
                    raise ValueError("Too large")
                source = io.BytesIO(stream.read())
            with Image.open(source, formats=["PNG", "JPEG", "WEBP"]) as image:
                if image.width * image.height > 16_000_000:
                    raise ValueError("Too large")
                size = ImageOps.exif_transpose(image).size
            if (width, height) not in [(None, None), size]:
                raise ValueError("Dimension mismatch")
            print(uid, size, "needs dimensions", width is None, "needs thumbnail", missing)
            # Prepare and validate the derivative before acquiring a row lock.
            body = media["thumbnail_bytes"](path, source) if missing else None
            if not apply or (width is not None and not missing):
                continue
            with conn.transaction():
                conn.execute("set local lock_timeout='2s'")
                conn.execute("set local idle_in_transaction_session_timeout='15s'")
                current = conn.execute("""
                    select id from public.bins where id=%s and image_path=%s
                    and moderation_status='approved' and updated_at=%s for update nowait
                """, (uid, path, stamp)).fetchone()
                if not current:
                    raise RuntimeError("Bin changed")
                if width is None and not conn.execute("""
                    select onlybins_seo_private.fill_dimensions(%s,%s,%s,%s,%s)
                """, (uid, path, stamp, *size)).fetchone()[0]:
                    raise RuntimeError("Bin changed")
                if body is not None:
                    media["store_thumbnail"](r2, bucket, path, body)
        except Exception as exc:
            failures += 1
            print(uid, "Review required", type(exc).__name__)
    print("Scanned", scanned, "originals read", processed, "failures", failures)
    if failures:
        raise SystemExit(1)
    return last_id, scanned


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("environment", choices=projects)
    parser.add_argument("--apply-to", choices=projects)
    parser.add_argument("--limit", type=int, default=10, choices=range(1, 101))
    parser.add_argument("--missing-only", action="store_true",
                        help="Scan up to 1,000 approved paths. Read only missing derivatives or dimensions.")
    parser.add_argument("--after", default="00000000-0000-0000-0000-000000000000")
    args = parser.parse_args()
    if args.apply_to and args.apply_to != args.environment:
        parser.error("Target mismatch")
    project = projects[args.environment]
    url = os.environ["ONLYBINS_DATABASE_URL"]
    db = urlsplit(url)
    if not (db.hostname == f"db.{project}.supabase.co" or
            ((db.hostname or "").endswith(".pooler.supabase.com") and
             db.username == "postgres." + project)):
        parser.error("Database does not match target")
    endpoint = os.environ["R2_S3_ENDPOINT"]
    if not re.fullmatch(r"https://[a-f0-9]{32}\.eu\.r2\.cloudflarestorage\.com/?", endpoint):
        parser.error("Expected EU R2 endpoint")
    bucket = "onlybins-media-" + args.environment
    import psycopg
    r2 = media["make_client"]("R2", endpoint, "auto", maintenance=True)
    scan = 1000 if args.missing_only else args.limit
    with psycopg.connect(url, sslmode="require", autocommit=True) as conn:
        rows = conn.execute("""
            select id,image_path,updated_at,image_width,image_height from public.bins
            where moderation_status='approved' and id>%s order by id limit %s
        """, (args.after, scan + 1)).fetchall()
        last_id, scanned = process_batch(
            conn, r2, bucket, rows[:scan], limit=args.limit,
            missing_only=args.missing_only, apply=bool(args.apply_to),
        )
        if scanned < len(rows):
            print("Continue this pass with --after", last_id)
        else:
            print("Pass complete. Start the next inventory without --after.")


if __name__ == "__main__":
    main()
