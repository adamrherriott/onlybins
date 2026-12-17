import { Heart } from "lucide-react";

/** A decorative confirmation, mounted only after the server accepts a Love or date. */
export function LiquidHeart() {
  return (
    <span className="liquid-heart" aria-hidden="true">
      <Heart />
      <Heart className="liquid-heart-fill" fill="currentColor" />
    </span>
  );
}
