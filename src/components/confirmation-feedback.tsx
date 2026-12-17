import { Check } from "lucide-react";

/** Decorative, single-shot confirmation. Never changes layout or announces a second message. */
export function ConfirmationPulse() {
  return (
    <span className="ob-confirmation-pulse" aria-hidden="true">
      <Check size={15} strokeWidth={2.5} />
    </span>
  );
}

export function ConfirmationStatus({
  message,
  confirmed = false,
  confirmationKey,
  className,
}: {
  message: string;
  confirmed?: boolean;
  confirmationKey?: string | number;
  className?: string;
}) {
  return (
    <p role="status" aria-live="polite" className={className}>
      {message && confirmed && <ConfirmationPulse key={confirmationKey} />}
      {message}
    </p>
  );
}
