import { formatScore } from "@/hooks/use-score-motion";

/** Accessible final value stays in the DOM throughout the visual count. */
export function AnimatedScore({
  id,
  value,
  digits = 0,
  suffix = "",
}: {
  id: string;
  value: number;
  digits?: number;
  suffix?: string;
}) {
  return (
    <span
      className="ob-score"
      data-score-id={id}
      data-score-value={value}
      data-score-digits={digits}
      data-score-suffix={suffix}
    >
      <span data-score-final>{formatScore(value, digits, suffix)}</span>
      <span data-score-visual aria-hidden="true" />
    </span>
  );
}
