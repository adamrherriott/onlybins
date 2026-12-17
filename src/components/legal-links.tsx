import { Link } from "@tanstack/react-router";

export function LegalLinks({ label = "Legal information" }: { label?: string }) {
  return (
    <nav className="legal-footer-links" aria-label={label}>
      <Link to="/about">About OnlyBins</Link>
      <Link to="/press">Press &amp; media</Link>
      <Link to="/terms">Terms of Use</Link>
      <Link to="/privacy">Privacy Notice</Link>
      <a href="mailto:support@onlybins.app">Support</a>
      <a href="mailto:hello@onlybins.app">Contact</a>
    </nav>
  );
}

export function PublicLegalMenu() {
  return (
    <details
      className="legal-menu"
      onClick={(event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a") &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey
        )
          event.currentTarget.open = false;
      }}
    >
      <summary aria-label="Information and policies">Info</summary>
      <LegalLinks label="Public information" />
    </details>
  );
}
