import { Link } from "@tanstack/react-router";

export function LegalLinks({
  label = "Legal information",
}: {
  label?: string;
}) {
  return (
    <nav className="legal-footer-links" aria-label={label}>
      <Link to="/about">About OnlyBins</Link>
      <a href="/press">Press &amp; media</a>
      <Link to="/terms">Terms of Use</Link>
      <Link to="/privacy">Privacy Notice</Link>
      <a href="mailto:support@onlybins.app">Support</a>
      <a href="mailto:hello@onlybins.app">Contact</a>
    </nav>
  );
}

export function PublicLegalMenu() {
  return (
    <details className="legal-menu">
      <summary aria-label="Information and policies">Info</summary>
      <LegalLinks label="Public information" />
    </details>
  );
}
