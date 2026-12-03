# OnlyBins R2 cutover checklist

## Before cutover

- Verify public bin images, Binboard thumbnails, avatar upload and removal, and approved-to-hidden transitions in the isolated preview. Check both responses and object removal.
- Create a separate private Standard R2 bucket with the EU jurisdiction and bind only that bucket in production. Keep the preview bucket and test database isolated.
- Inventory the live `bin-images` and `avatars` buckets. On the first read-only inventory they held 49 bin photos and two avatars, about 47 MB in total. Use a fresh count at cutover.
- Use `scripts/copy-media.py` for a read-only inventory first, then copy and verify against the production bucket. Preserve names under `bin-images/` and `avatars/`. Keep source objects for rollback. A missing thumbnail can use the original.
- Reconcile rows and objects added, changed or removed during the copy. Run the final reconciliation while writes are paused, or demonstrate that all changes during the copy reached both stores. A matching file count alone is insufficient.
- Review and publish an updated Privacy Notice through the versioned release process. Describe Cloudflare R2 as the service that stores and serves images, the EU location of the image bucket, and the Supabase copies kept during the transition. Confirm retention and deletion details against the final configuration.
- Record the current production Worker deployment ID and obtain approval before switching traffic.

## After cutover

- Check an existing approved bin, the Binboard, public and private avatars, pending uploads, and both owner and moderator removal. Use disposable records for write tests.
- Confirm the production app uses the production R2 bucket and check Supabase egress by service against the pre-cutover baseline. Keep the Supabase source copies during validation.
- Investigate any missing image before deleting a source copy. Honour removal requests in both stores throughout the transition.

## Rollback

Disable `ONLYBINS_R2_READS` and redeploy the last known-good production configuration, or restore the recorded Worker deployment if the configuration change does not resolve the problem. The app still writes originals to Supabase, so keep those objects and their database references until the rollback window is closed. Verify that a previously approved image loads again and pending or hidden images remain inaccessible. Reconcile the R2 bucket against removals processed during rollback before enabling it again.
