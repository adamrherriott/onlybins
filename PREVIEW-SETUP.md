# OnlyBins push notification preview

1. Extract this ZIP into the root of the `feature/push-notifications` checkout, keeping the folder structure. This is the complete push preview update and includes the original opt-in, email preference and privacy changes.
2. In **onlybins-legal-test**, run the two SQL migrations in order. Start with `20261128000000_communication_preferences.sql`, then run `20261128000100_push_campaigns.sql`. The existing sign-up agreement release and database hashes still match.
3. Generate a preview-only VAPID pair with `npx --yes web-push generate-vapid-keys --json`. In the Cloudflare preview Worker, set `VAPID_PUBLIC_KEY` as a variable and `VAPID_PRIVATE_KEY` as an encrypted secret. Keep the same pair across preview redeploys. The preview also needs its existing isolated Supabase service-role secret.
4. Generate a separate scheduler secret with `openssl rand -hex 32`. Add it as the Cloudflare preview Worker encrypted secret `PUSH_BATCH_SECRET`. Deploy the branch preview. In **onlybins-legal-test** Vault, add the same value under the name `onlybins_push_batch_secret`. Add your deployed HTTPS preview origin (without a trailing slash) under the name `onlybins_push_origin`. Keep the scheduler secret out of source files and use separate secrets for production.
5. Enable **Cron** and the `pg_net` extension in **onlybins-legal-test**. In its SQL Editor, run the following to start the scheduler.

```sql
select cron.schedule(
  'onlybins-push-batches',
  '* * * * *',
  $job$
  select net.http_post(
    url := rtrim(origin.decrypted_secret, '/') || '/api/internal/push-batch',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || token.decrypted_secret,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets origin
  cross join vault.decrypted_secrets token
  where origin.name = 'onlybins_push_origin'
    and token.name = 'onlybins_push_batch_secret';
  $job$
);
```

The job calls the preview Worker once a minute. A healthy endpoint responds with HTTP 204. HTTP 401 indicates the secrets differ. HTTP 503 indicates a Worker configuration or database error. If the preview URL changes, update the Vault origin. To stop the job, run `select cron.unschedule('onlybins-push-batches');` in the same project.

## Test on a device

1. On the preview, sign in as an admin on the device you want to test. Open **My OnlyBins** and enable push. On iPhone or iPad, first open OnlyBins from its Home Screen installation. Use the same preview origin for subscribing and testing.
2. In **Moderation → Send a push notification**, choose **My subscribed devices**, review the message and send. Progress appears under **Latest send**. The next scheduler run should process the batch. Check that the notification arrives with the app in the background and opens the selected page when tapped.
3. Create and verify a new preview account, then sign in with it and submit a bin for moderation. An opted-in admin device should get one alert for the confirmed sign-up and another for the pending bin. Tap each to open Moderation. Verify that an opted-in ordinary member receives neither alert.
4. Turn off push on the admin device and confirm it stops receiving new sends. Also verify that an ordinary member cannot use the send form and that optional email preferences persist after signing back in.

Each scheduler run processes up to 15 devices for the oldest pending campaign. The audience is fixed at send time and devices that opt out before processing are skipped. A 45-device send normally takes three scheduler runs, assuming no older campaigns are ahead of it. Campaigns still pending after an hour are marked failed to prevent stale sends. The Worker does not automatically resend an unconfirmed delivery because the push service could already have accepted it. An accepted result confirms acceptance by the service, and device delivery should be checked on the phone.
