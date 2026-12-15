# OnlyBins — Development Roadmap

**Last updated: 15 December 2026**

Production: https://onlybins.app

OnlyBins is an independent, dating-inspired social platform celebrating bins and waste infrastructure from around the world.

This roadmap is a living record of completed functionality, outstanding improvements, future ideas and technical maintenance.

It is not a commitment to deliver every proposed feature.

## 1. Development objectives

- Grow an active, international community of bin enthusiasts.
- Encourage users to return regularly.
- Make discovering, uploading and sharing bins enjoyable.
- Maintain the distinctive OnlyBins brand and humour.
- Keep the application secure, accessible and reliable.
- Keep operating costs as low as reasonably possible.
- Protect production users through isolated testing.
- Avoid advertising and unnecessary commercialisation.

## 2. Completed functionality

### Core application

- [x] OnlyBins branding and visual identity.
- [x] Responsive mobile and desktop layouts.
- [x] Production domain: onlybins.app.
- [x] Cloudflare application hosting.
- [x] GitHub-based development and deployment.
- [x] Progressive Web App installation.
- [x] Custom application icons and favicon.
- [x] Public About, FAQ, Privacy, Terms, Support and Contact pages.

### Accounts and authentication

- [x] Account registration.
- [x] Secure sign-in.
- [x] Unique usernames.
- [x] Email verification.
- [x] Verification email resend.
- [x] Password reset.
- [x] Age confirmation for users aged 18 or over.
- [x] Terms and Privacy Policy acceptance.
- [x] Restricted voting and uploading for unverified accounts.
- [x] Profile photographs.
- [x] Account deletion process.
- [x] User notification preferences.

### Discover

- [x] Love and Pass voting.
- [x] Touch-based swipe interactions.
- [x] Desktop mouse interactions.
- [x] Persistent voting.
- [x] Duplicate vote prevention.
- [x] Stacked Discover cards.
- [x] Randomised Discover ordering.
- [x] Randomised signed-out Discover experience.
- [x] Direct access to individual bin profiles.
- [x] Voting from individual bin profiles.
- [x] Already-voted messaging.

### Uploads and moderation

- [x] Photograph uploads.
- [x] Camera-based uploads.
- [x] Bin titles and descriptions.
- [x] Bin categories.
- [x] Location information.
- [x] Photograph cropping and zooming.
- [x] Image compression.
- [x] Cloudflare R2 image storage.
- [x] Pending moderation queue.
- [x] Administrator approval and rejection.
- [x] Moderation decisions from bin profiles.
- [x] Owner submission management.
- [x] Image cleanup processes.
- [x] Additional categories including bin stores, bring banks, bin trucks and reverse vending machines.

### World Bin Map

- [x] Interactive world globe.
- [x] Detailed local maps.
- [x] Consistent global and local map branding.
- [x] Manual map exploration and zooming.
- [x] Approximate public bin locations.
- [x] Device location support.
- [x] Supported photograph EXIF location extraction.
- [x] Manual map pin selection.
- [x] Owner location editing.
- [x] Administrator location editing.
- [x] Individual bin profile maps.
- [x] Responsive bin profile map placement.

### Bin profiles and sharing

- [x] Individual public bin profiles.
- [x] Photograph and description display.
- [x] Contributor information.
- [x] Love and Pass voting.
- [x] Shareable public links.
- [x] Downloadable branded bin cards.
- [x] Social sharing metadata.
- [x] Approval-checked public photographs.
- [x] Smaller social preview image renditions.
- [x] Location maps.

### Binboard

- [x] Weekly leaderboard.
- [x] Monthly leaderboard.
- [x] Yearly leaderboard.
- [x] All-time leaderboard.
- [x] UTC-based leaderboard periods.
- [x] Database-backed public aggregates.
- [x] Bin of the Week.
- [x] Speed Dating leaderboard.

### Binfluencers

- [x] Bin Lover leaderboard.
- [x] Love Shared leaderboard.
- [x] Most Loved leaderboard.
- [x] Most Bins leaderboard.
- [x] Contributor rankings.

### Speed Dating

- [x] Dedicated Speed Dating navigation.
- [x] Head-to-head bin comparisons.
- [x] Generated bin match-ups.
- [x] Ongoing participation rather than a single weekly battle.
- [x] Maximum of 20 match-ups per user per day.
- [x] Participation involving a user's own bins.
- [x] Separate Speed Dating rankings.
- [x] Dating-inspired daily limit messaging.

### Achievements

- [x] Achievement and badge system.
- [x] Achievement progress indicators.
- [x] Milestone-based achievements.
- [x] Branded achievement designs.
- [x] Achievement notification functionality.

### My OnlyBins

- [x] Account management.
- [x] Profile photograph management.
- [x] Personal bin collection.
- [x] Submission and moderation status.
- [x] Personal bin deletion.
- [x] Personal achievements.
- [x] Notification preferences.

### Push notifications

- [x] Web push notification subscriptions.
- [x] Device subscription management.
- [x] Administrator notification management.
- [x] Administrator alerts for new registrations.
- [x] Administrator alerts for pending submissions.
- [x] Bin of the Week notifications.
- [x] Achievement notifications.
- [x] Administrator self-testing.
- [x] Subscriber broadcasts.
- [x] Notification campaign and delivery tracking.
- [x] Notification sending restrictions.
- [x] Discover notification destination.
- [x] Map notification destination.
- [x] Speed Dating notification destination.
- [x] Upload notification destination.
- [x] Binboard notification destination.
- [x] Binfluencers notification destination.
- [x] My OnlyBins notification destination.
- [x] My Achievements notification destination.

### Administration

- [x] Dedicated Admin navigation.
- [x] Administrator-only access.
- [x] Overview dashboard.
- [x] User, bin and voting statistics.
- [x] Moderation queue.
- [x] Bin management.
- [x] Push notification management.
- [x] Top contributor information.
- [x] Bin of the Week management.

### Infrastructure and security

- [x] Migration to the onlybins.app domain.
- [x] Cloudflare Workers hosting.
- [x] Cloudflare R2 image storage.
- [x] Supabase database and authentication.
- [x] Separate production and testing databases.
- [x] Separate production and testing image storage.
- [x] Cloudflare branch previews.
- [x] Database row-level security.
- [x] Server-side authorisation.
- [x] Approval-filtered public content.
- [x] Dedicated preview notification Edge Function.
- [x] Separate preview notification credentials.
- [x] GitHub pull request workflow.

### Communications and discoverability

- [x] hello@onlybins.app email address.
- [x] support@onlybins.app email address.
- [x] Outbound email capability.
- [x] OnlyBins LinkedIn presence.
- [x] Bin of the Week social content.
- [x] Google Search Console verification.
- [x] Bing Webmaster Tools verification.
- [x] Weekly SEO monitoring.
- [x] Updated GitHub README.
- [x] Updated coding agent instructions.
- [x] Updated preview deployment documentation.
- [x] Updated development roadmap.

## 3. Near-term development priorities

These are proposed improvements rather than fixed delivery commitments.

### Community engagement

- [ ] Weekly themed bin challenges.
- [ ] Automated challenge selection and announcements.
- [ ] Additional bin-related and dating-inspired achievements.
- [ ] Hidden achievements and Easter eggs.
- [ ] Bin-go collection challenges.
- [ ] Bin Passport geographical collection tracking.
- [ ] Secret Admirer feature.
- [ ] Further improvements to Speed Dating.
- [ ] Themed or category-specific bin competitions.

### Personalised notifications

Review existing functionality before implementing additional notification triggers.

- [ ] Notifications when a user's bin receives Love.
- [ ] Notifications for significant leaderboard changes.
- [ ] Notifications when another bin overtakes a user's bin.
- [ ] Challenge-related notifications.
- [ ] Notifications when a user's bin is selected for special competitions.
- [ ] Optional activity summaries and digests.
- [ ] Review notification frequency as the community grows.
- [ ] Further improvements to notification preference management.

### Recognition and profiles

- [ ] Confirm Bin of the Week badges and repeat-win counters are fully implemented.
- [ ] Additional contributor recognition.
- [ ] Review Binfluencer voting activity statistics.
- [ ] Expanded personal collection statistics.
- [ ] Review Binfluencer of the Week functionality.
- [ ] Additional profile personalisation.

### Administration and analytics

Review existing dashboard functionality before implementing these enhancements.

- [ ] Interactive administration charts.
- [ ] Daily, weekly and monthly active user reporting.
- [ ] Registered versus active user reporting.
- [ ] User retention and engagement reporting.
- [ ] Historical Bin of the Week records.
- [ ] Improved contributor filtering and reporting.
- [ ] Notification subscription and engagement statistics.
- [ ] Speed Dating participation analytics.
- [ ] Achievement completion statistics.
- [ ] Dedicated administrator dashboard application or installable interface.

### Voluntary support

- [ ] Review Ko-fi integration.
- [ ] Add a discreet voluntary support link within My OnlyBins if not already present.
- [ ] Maintain a free, advertising-free user experience.

## 4. Longer-term feature ideas

### Native mobile applications

- [ ] Develop an Android application.
- [ ] Investigate Trusted Web Activity or alternative Android packaging.
- [ ] Review Google Play publication requirements and costs.
- [ ] Investigate an iOS application.
- [ ] Review Apple App Store publication requirements and costs.
- [ ] Preserve compatibility with the existing web application.
- [ ] Avoid unnecessary duplication of application code.

### Competitions

- [ ] Weekly knockout tournaments.
- [ ] Country-versus-country competitions.
- [ ] Category-specific competitions.
- [ ] World Cup of Bins.
- [ ] Special seasonal events.
- [ ] Community-nominated competitions.

### Sharing and community growth

- [ ] Additional shareable achievement cards.
- [ ] Shareable contributor milestones.
- [ ] Shareable Bin Passport summaries.
- [ ] Additional social sharing formats.
- [ ] Explore optional user referral functionality.
- [ ] Explore additional community discovery features.

## 5. Promotion and audience growth

### Media and outreach

- [ ] Prepare an OnlyBins media and press pack.
- [ ] Identify suitable newspapers and publications.
- [ ] Approach relevant journalists and editors.
- [ ] Explore app-of-the-week and unusual website features.
- [ ] Approach waste and recycling industry publications.
- [ ] Explore podcast coverage.
- [ ] Explore relevant content creator collaborations.
- [ ] Continue regular Bin of the Week social posts.

### SEO and discoverability

- [x] Establish weekly SEO reporting.
- [ ] Monitor Google and Bing indexing.
- [ ] Improve organic search visibility.
- [ ] Review sitemap coverage as the app grows.
- [ ] Improve discoverability of public bin profiles.
- [ ] Review structured data opportunities.
- [ ] Improve discoverability through AI-powered search services.
- [ ] Monitor organic registrations and referral sources where available.

### Community growth indicators

Track where practical:

- Registered users.
- Verified users.
- Active users.
- New registrations.
- Organic registrations.
- Approved bins.
- Votes cast.
- Speed Dating participation.
- Push notification subscriptions.
- Returning users.
- Geographic coverage.
- Search visibility.

Avoid collecting unnecessary personal information.

## 6. Technical maintenance

### Performance

- [ ] Review duplicate map component rendering on bin profiles.
- [ ] Monitor application bundle sizes.
- [ ] Monitor R2 storage and operations.
- [ ] Monitor Supabase egress and database usage.
- [ ] Review image compression and delivery efficiency.
- [ ] Reduce unnecessary network requests.
- [ ] Review database query performance as usage grows.
- [ ] Monitor map loading performance.
- [ ] Review performance on older mobile devices.

### Reliability

- [ ] Periodically review application error logs.
- [ ] Review notification delivery failures.
- [ ] Verify account deletion and image cleanup processes.
- [ ] Review database backup and recovery arrangements.
- [ ] Review deployment rollback procedures.
- [ ] Maintain automated tests for critical functionality.
- [ ] Review dependencies for security and compatibility updates.
- [ ] Review historical Lovable dependencies before considering removal.

### Accessibility

- [ ] Review keyboard navigation.
- [ ] Review screen reader compatibility.
- [ ] Review colour contrast.
- [ ] Review touch target sizes.
- [ ] Review reduced-motion support.
- [ ] Review mobile layouts across different screen sizes.

### Security and privacy

- [ ] Periodically review database access policies.
- [ ] Review administrative permissions.
- [ ] Review public image and metadata access.
- [ ] Review location privacy protections.
- [ ] Review account and data deletion processes.
- [ ] Review notification consent and preferences.
- [ ] Keep Privacy Policy and Terms of Use aligned with functionality.

## 7. Future email aliases

The existing hello@ and support@ addresses are sufficient for current requirements.

The following are retained as ideas, not immediate implementation tasks:

- adam@
- press@
- privacy@
- feedback@
- noreply@
- love@
- hotbins@
- binfluencer@
- dumped@
- dirtytalk@
- trashmail@

Only create additional addresses where there is a clear operational need.

## 8. Development principles

Before implementing any roadmap item:

1. Check whether the functionality already exists.
2. Confirm the intended scope with the project owner.
3. Consider user benefit and likely engagement.
4. Consider infrastructure and operating costs.
5. Implement using the isolated testing environment.
6. Review the Cloudflare preview.
7. Obtain approval before production deployment.
8. Verify the production release.
9. Update this roadmap where appropriate.

Do not introduce paid services or subscriptions without approval.

Do not prioritise feature quantity over reliability, usability or community engagement.

Refer to AGENTS.md and PREVIEW-SETUP.md for detailed development requirements.

## 9. Maintaining this roadmap

Completed items should be marked only when implemented.

Implementation, deployment and end-to-end verification are distinct milestones.

Where functionality is partially implemented, retain the outstanding verification or enhancement task.

New ideas can be added without committing to their delivery.

Historical implementation details and individual changes are retained in GitHub commit and pull request history.

Review priorities regularly as the OnlyBins community grows.

---

**OnlyBins — there's plenty more bins in the sea.**
