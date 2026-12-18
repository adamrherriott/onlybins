import { Link } from "@tanstack/react-router";
import { Instagram, Linkedin } from "lucide-react";

export function LegalLinks({ label = "Legal information" }: { label?: string }) {
  return (
    <nav className="legal-footer-links" aria-label={label}>
      <Link to="/about">About OnlyBins</Link>
      <Link to="/press">Press &amp; media</Link>
      <Link to="/terms">Terms of Use</Link>
      <Link to="/privacy">Privacy Notice</Link>
      <a href="mailto:support@onlybins.app">Support</a>
      <a href="mailto:hello@onlybins.app">Say hello</a>
      <a
        href="https://www.linkedin.com/company/onlybins/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <Linkedin size={15} aria-hidden="true" />
        LinkedIn
      </a>
      <a
        href="https://www.instagram.com/onlybins.app"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        <Instagram size={15} aria-hidden="true" />
        Instagram
      </a>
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
