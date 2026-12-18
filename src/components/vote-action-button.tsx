import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Pending is acknowledgement of input, not confirmation of a saved vote. */
export function VoteActionButton({
  pending = false,
  disabled,
  className,
  ...props
}: ButtonProps & { pending?: boolean }) {
  return (
    <Button
      {...props}
      className={cn("vote-action", className)}
      disabled={disabled || pending}
      data-vote-pending={pending ? "true" : undefined}
      aria-busy={pending || undefined}
    />
  );
}
