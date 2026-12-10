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
  component: () => <LegalDocumentPage document="privacy" />,
});
