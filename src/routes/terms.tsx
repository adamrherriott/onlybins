import { createFileRoute } from "@tanstack/react-router";
import { LegalDocumentPage } from "@/components/legal-document";
import { pageHead } from "@/lib/bins";

export const Route = createFileRoute("/terms")({
  head: () => pageHead("Terms of Use", "Read the OnlyBins Terms of Use.", { path: "/terms" }),
  component: () => <LegalDocumentPage document="terms" />,
});
