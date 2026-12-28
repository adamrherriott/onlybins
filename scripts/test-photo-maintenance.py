"""Offline regression checks. Do not use network credentials."""
from contextlib import nullcontext
import io
from pathlib import Path
import runpy
import unittest
from unittest.mock import Mock

from PIL import Image

process = runpy.run_path(str(Path(__file__).with_name("photo-maintenance.py")))["process_batch"]


class StorageError(Exception):
    def __init__(self, code):
        self.response = {"ResponseMetadata": {"HTTPStatusCode": code}}


class OfflineBucket:
    class exceptions:
        ClientError = StorageError

    def __init__(self):
        source = io.BytesIO()
        exif = Image.Exif()
        exif[274] = 6
        Image.new("RGB", (800, 400), "blue").save(source, format="JPEG", exif=exif)
        self.original = source.getvalue()
        self.objects = {}
        self.reads = []
        self.denied = False

    def head_object(self, *, Key, Bucket):
        if self.denied:
            raise StorageError(403)
        if Key not in self.objects:
            raise StorageError(404)

    def put_object(self, *, Key, Bucket, Body, ContentType, IfNoneMatch):
        assert Bucket == "test" and IfNoneMatch == "*" and ContentType == "image/jpeg"
        assert Key.startswith("bin-thumbnails/")
        if Key in self.objects:
            raise StorageError(412)
        self.objects[Key] = Body

    def get_object(self, *, Key, Bucket):
        assert Bucket == "test"
        self.reads.append(Key)
        body = self.original if Key.startswith("bin-images/") else self.objects[Key]
        return {"Body": io.BytesIO(body), "ContentType": "image/jpeg", "ContentLength": len(body)}


class Maintenance(unittest.TestCase):
    def setUp(self):
        self.r2 = OfflineBucket()
        self.db = Mock()
        self.db.transaction.return_value = nullcontext()
        self.db.execute.return_value.fetchone.return_value = (True,)
        self.rows = [(1, "a", "v1", 400, 800), (2, "b", "v1", None, None)]

    def batch(self, apply=False, limit=10):
        return process(self.db, self.r2, "test", self.rows, limit=limit,
                       missing_only=True, apply=apply)

    def test_dry_run_is_bounded_and_read_only(self):
        self.assertEqual(self.batch(limit=1), (1, 1))
        self.db.execute.assert_not_called()
        self.assertEqual(self.r2.objects, {})
        self.assertEqual(self.r2.reads, ["bin-images/a"])

    def test_orientation_backfill_and_idempotent_retry(self):
        self.r2.objects["bin-thumbnails/a"] = b"existing"
        self.assertEqual(self.batch(apply=True), (2, 2))
        self.assertEqual(self.r2.objects["bin-thumbnails/a"], b"existing")
        with Image.open(io.BytesIO(self.r2.objects["bin-thumbnails/b"])) as small:
            small.load()
            self.assertEqual(small.size, (160, 320))
            self.assertFalse(small.getexif())
        sql, params = self.db.execute.call_args.args
        self.assertIn("fill_dimensions", sql)
        self.assertEqual(params, (2, "b", "v1", 400, 800))
        self.rows[1] = (2, "b", "v2", 400, 800)
        self.r2.reads.clear()
        self.db.reset_mock()
        self.batch(apply=True)
        self.assertFalse(self.r2.reads)
        self.db.execute.assert_not_called()

    def test_stale_or_withdrawn_bin_skips_storage(self):
        self.db.execute.return_value.fetchone.return_value = None
        with self.assertRaises(SystemExit):
            self.batch(apply=True, limit=1)
        self.assertFalse(self.r2.objects)
        self.assertIn("moderation_status='approved'", self.db.execute.call_args.args[0])

    def test_no_replacement_on_storage_failure(self):
        self.r2.denied = True
        with self.assertRaises(SystemExit):
            self.batch(apply=True)
        self.assertFalse(self.r2.reads)
        self.assertFalse(self.r2.objects)
        self.db.execute.assert_not_called()


if __name__ == "__main__":
    unittest.main()
