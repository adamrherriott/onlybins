import type { SignupDeclarations } from "@/lib/signup-legal";
import { legalRelease } from "@/lib/legal-release";

export function SignupLegalFields({
  value,
  onChange,
  context = "signup",
}: {
  context?: "signup" | "rollout";
  value: SignupDeclarations;
  onChange: (value: SignupDeclarations) => void;
}) {
  return (
    <fieldset className="signup-legal">
      <legend>
        {context === "signup" ? "Before you join" : "Your agreement"}
      </legend>
      {legalRelease.status === "draft" && (
        <p className="legal-draft" role="status">
          {context === "signup"
            ? "New registrations will open when our Terms of Use and Privacy Notice are ready. You can read the drafts below. Existing members can still sign in."
            : "The launch documents are still being prepared. You can read the drafts below."}
        </p>
      )}
      <p className="signup-privacy">
        The Terms allow OnlyBins to feature approved bin photos and usernames in
        our own LinkedIn and Instagram highlights. You can opt out by emailing
        support@onlybins.app and keep using the app. Calendars, merchandise and
        paid ads need separate permission.
      </p>
      <div className="legal-check">
        <input
          id="signup-terms"
          name="terms"
          type="checkbox"
          required
          checked={value.terms}
          onChange={(event) =>
            onChange({ ...value, terms: event.target.checked })
          }
        />
        <div>
          <label htmlFor="signup-terms">I agree to the Terms of Use.</label>{" "}
          <a href="/terms" target="_blank" rel="noopener noreferrer">
            Read the Terms of Use (opens in a new tab)
          </a>
        </div>
      </div>
      <div className="legal-check">
        <input
          id="signup-adult"
          name="adult"
          type="checkbox"
          required
          checked={value.adult}
          onChange={(event) =>
            onChange({ ...value, adult: event.target.checked })
          }
        />
        <label htmlFor="signup-adult">I confirm that I am 18 or over.</label>
      </div>
      <p className="signup-privacy">
        Our{" "}
        <a href="/privacy" target="_blank" rel="noopener noreferrer">
          Privacy Notice (opens in a new tab)
        </a>{" "}
        explains how we use your information. We send essential account and
        security messages. We do not send promotional emails at launch.
      </p>
    </fieldset>
  );
}
