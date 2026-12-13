import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/legal-document";
import { pageHead } from "@/lib/bins";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy Notice",
      "How OnlyBins uses personal information and how to contact us.",
      { path: '/privacy' },
    ),
  component: () => (
    <>
      <LegalDocumentPage document="privacy" />
      <section id="engagement-privacy" className="legal-draft">
        <h2>Phase 1 preview · battles, badges and push</h2>
        <p>
          OnlyBins records your battle choice privately to enforce one vote. The public can see
          aggregate results and earned badges on your username’s profile. We use participation
          records to run competitions and award badges. We count signed-in activity by UK calendar
          day to measure repeat visits and improve the app. These records use your account
          identifier. We do not add an analytics cookie.
        </p>
        <p>
          Optional personalised push uses your consent. An existing device subscription alone does
          not enable any new category. You can connect a device using your existing choices, or
          expressly accept all the listed alert types together. In My OnlyBins, open Communication preferences to choose
          categories, withdraw permission, set quiet hours or change summary frequency. A factual
          upload decision can also be viewed in My Bins. Declining push has no effect on voting or
          uploads.
        </p>
        <p>
          We keep the wording version, choices and time of each consent change. Account closure
          removes account-linked engagement records. Push-service acceptance records describe the
          service response. A notification open is recorded only when a signed-in member follows its
          link. These measures cannot confirm that a particular device displayed a message.
        </p>
      </section>
    </>
  ),
});
