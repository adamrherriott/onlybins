# OnlyBins Stage 2: accounts, uploads and moderation

## Approval and connection
This is the proposed schema and security policy for approval **before any database changes**. No authentication, storage or database settings have been changed.

The connection check reports no connected backend, and the generated integration files are absent. Connect your existing externally managed Supabase project in **Settings → General → External Supabase → Connect**. This plan does not create a replacement Lovable Cloud project. After connection, inspect existing tables, policies and authentication settings before applying additive changes; do not overwrite existing data.

## What Stage 2 delivers
- Email/password registration, login, logout, persistent sessions, confirmation-email states and password recovery with a dedicated new-password page.
- Unique usernames, optional display names, avatar uploads, joined date and editable persistent account profiles. Email remains the login credential; usernames are display handles.
- Real bin photo preview and confirmation, saved submissions, owner editing/deletion and visible moderation status.
- Discover and bin detail pages show actual approved submissions. New or edited submissions await approval; owners can still see their own pending, rejected or hidden submissions.
- Administrator-only queue to approve, reject, hide or remove submissions and review reports, with an audit trail.
- Clear loading, empty, success and recoverable error states, including duplicate usernames, expired reset links, failed uploads and denied access.
- Replace Stage 1 demo decisions/rankings with inactive Stage 3 states. Do not activate voting, leaderboards, achievements, public profile pages or sharing.

## Proposed schema
All IDs use UUIDs; timestamps use timezone-aware UTC values. Foreign keys prevent orphaned records.

| Table | Fields and constraints | Stage 2 purpose |
|---|---|---|
| `profiles` | `id` references `auth.users` with cascade deletion; `username` case-insensitively unique; `display_name`, `avatar_url`, `created_at` | Created automatically on signup; stores no email, password or role. |
| `bins` | `id`, `owner_id`, `title` (1–80 characters), `caption` (maximum 300), `city`, `country`, `category`, `image_path`, `moderation_status`, `created_at`, `updated_at` | Required nonblank fields; category restricted to the five specification categories; statuses pending/approved/rejected/hidden; default pending. |
| `votes` | `id`, `bin_id`, `voter_id`, `decision` (love/pass), `created_at`; unique `(bin_id, voter_id)` | Specification schema only. No client write permissions or voting handlers in Stage 2. |
| `reports` | `id`, `bin_id`, `reporter_id`, `reason`, `status`, `created_at` | Authenticated reporting of approved bins; administrator review; reasons bounded and nonblank. |
| `user_roles` | `id`, `user_id`, `role`; unique `(user_id, role)` | Separate administrator grants; never placed in editable profiles. |
| `moderation_actions` | `id`, `bin_id`, `administrator_id`, `action`, `reason`, previous/new status, `created_at` | Append-only administrator audit log; preserve records when a bin is removed. |
| `voting_rules` | Singleton settings row with `allow_self_voting = true` | Reserved for Stage 3; no voting implementation. |
| `leaderboard_snapshots` | `id`, period type/start/end, bin reference, rank, positive/total votes, score, `created_at` | Reserved historical-results schema; empty and inaccessible to app clients until Stage 3. |

Normalize usernames to lowercase, permit letters/numbers/underscores, and enforce a proposed 3–30-character limit in both registration and the database. A unique index, not a client availability check, decides uniqueness. A signup trigger creates the profile atomically and fails cleanly on a duplicate username.

## Proposed row-level security and permissions
Enable RLS on **every** application table, including dormant Stage 3 tables. Explicit table grants accompany the policies; grant nothing to visitors unless needed for approved content.

| Resource | Visitor | Signed-in owner/user | Administrator |
|---|---|---|---|
| Profiles | Only safe attribution fields needed for approved submissions; no account email or private data | Read/edit own profile; cannot change ID, joined date or roles | Read for moderation, not edit others' profiles by default |
| Bins | Read approved rows only | Create only as self with pending status; read all own states; edit/delete own submissions | Read all states; moderate through authenticated privileged operations |
| Images | Read only images belonging to currently approved bins | Upload under own user-ID folder; access own unpublished images | Access images needed for moderation |
| Reports | No access | Create as self for approved bins; read own reports; no arbitrary updates | Read and resolve reports |
| Roles | No access | Read own role membership; no insert/update/delete | No app-based role granting in this stage |
| Moderation audit | No access | No access | Read audit entries; append only through the verified moderation operation |
| Votes, settings, snapshots | No access | No vote writes or snapshot access | No voting or ranking actions; self-voting setting cannot be changed by ordinary users |

Database checks/triggers prevent owners from approving their own uploads, spoofing ownership or modifying administrator-controlled fields. Editing any approved submission returns it to pending. Moderation verifies both the signed-in identity and an administrator role on the server; hiding content also revokes new image access. UI restrictions alone never grant or deny privileged access.

## Image handling and abuse prevention
- Use a **private** bin-image bucket so knowing an unpublished image path does not grant access. Storage RLS ties access to the bin's current moderation state and owner. Use short-lived signed access for approved images; previously issued links may remain usable until expiry.
- Accept JPEG, PNG and WebP up to 10 MB. Validate file type, size and successful image decoding; re-encode resized images to strip EXIF/GPS metadata before storage. Enforce server-side and bucket limits rather than trusting the browser alone.
- Avatar images use a separate restricted bucket and safe image processing.
- Track cleanup of failed/abandoned uploads and delete replaced or removed files without exposing other users' files.
- Apply durable per-user submission/report rate limits and bounded input validation. Proposed initial limits: 10 submissions and 20 reports per hour; duplicate unresolved reports from one user for one bin are rejected. Authentication uses the external project's confirmation and rate-limit settings; do not silently enable auto-confirmation.

## Technical implementation
- Use generated browser and authenticated server clients after the external connection is established. Keep privileged credentials server-only.
- Keep public content routes top-level. Put Upload, My OnlyBins and moderation behind the managed authenticated layout, with additional server-side administrator checks for moderation.
- Keep authentication state in one shared root listener; show signed-in account/logout controls. On logout, cancel pending queries, clear private cache, sign out and replace navigation history with the login page.
- Use authenticated server functions for private operations. Apply approval/rejection and audit insertion atomically. Public reads project approved content only; private queries provide separate owner/admin paths.
- Keep validation in browser-safe shared modules and tests; preserve the existing visual identity and stale-page recovery.

## Verification before completion
Test concrete database constraints and the real registration → confirmation/login → upload → owner pending view → administrator approval → visitor Discover flow. Check password recovery, profile/avatar edits, submission edits returning to pending, deletion and logout on desktop/mobile.

Exercise RLS with visitor, owner, unrelated-user and administrator identities: attempt unpublished row/image reads, ownership spoofing, approval changes, cross-user editing and self-promotion. Verify grants and dormant tables' deny-by-default access. Scan backend security and verify approved content reads back through the UI.

If the external integration cannot supply authenticated automated test sessions, state that limitation and perform available public/database checks; never claim an authenticated end-to-end check passed without actually exercising it.

## First administrator setup
After implementation, provide exact instructions and SQL for your external project's SQL editor:
1. Register and confirm the intended administrator account normally.
2. Verify the account's UUID against its email in the trusted authentication dashboard.
3. Insert that verified UUID into `user_roles` with the administrator role from the trusted SQL editor; do not expose this action in registration or profile editing.
4. Sign in again, confirm moderation access, and verify an ordinary account is denied. Explain how to revoke the role securely.

## Not included
No vote submission, live vote counts, leaderboard calculation/results, social sharing or public profile pages. Stage 3 keeps **self-voting enabled** and will add its own approved-bin and unique-vote policies; this schema introduces no owner exclusion.