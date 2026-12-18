import { useEffect, useRef, useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";

const HOLD_MS = 1000;

type Props = Pick<ButtonProps, "size" | "variant" | "disabled"> & {
  label: string;
  confirmation: string;
  onConfirm: () => void;
  busyLabel?: string | undefined;
};

/** Hold, then release inside the button. Keyboard/assistive activation uses a confirmation prompt. */
export function HoldToConfirm({
  label,
  confirmation,
  onConfirm,
  disabled,
  busyLabel,
  ...props
}: Props) {
  const press = useRef<{ id: number; timer: ReturnType<typeof setTimeout>; ready: boolean } | null>(
    null,
  );
  const [phase, setPhase] = useState<"idle" | "holding" | "ready">("idle");

  function cancel() {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setPhase("idle");
  }

  useEffect(() => {
    if (!disabled) return;
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setPhase("idle");
  }, [disabled]);

  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) cancel();
    }
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
    };
  }, []);

  const currentPhase = disabled ? "idle" : phase;
  return (
    <Button
      {...props}
      type="button"
      disabled={disabled}
      className="relative isolate touch-pan-y select-none overflow-hidden"
      aria-label={label}
      title="Hold for one second, then release to confirm. Keyboard activation opens a confirmation prompt."
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (disabled || event.button !== 0 || event.isPrimary === false || press.current) return;
        const id = event.pointerId;
        event.currentTarget.setPointerCapture?.(id);
        press.current = {
          id,
          ready: false,
          timer: setTimeout(() => {
            if (!press.current || press.current.id !== id) return;
            press.current.ready = true;
            setPhase("ready");
          }, HOLD_MS),
        };
        setPhase("holding");
      }}
      onPointerMove={(event) => {
        if (!press.current || press.current.id !== event.pointerId) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          cancel();
      }}
      onPointerUp={(event) => {
        if (!press.current || press.current.id !== event.pointerId) return;
        const ready = press.current.ready;
        const rect = event.currentTarget.getBoundingClientRect();
        const inside =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        cancel();
        if (ready && inside && !disabled) onConfirm();
      }}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onBlur={cancel}
      onKeyDown={(event) => {
        if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
      }}
      onClick={(event) => {
        if (event.detail === 0 && !disabled && window.confirm(confirmation)) onConfirm();
      }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 origin-left bg-current opacity-20"
        style={{
          transform: currentPhase === "idle" ? "scaleX(0)" : "scaleX(1)",
          transition: currentPhase === "holding" ? "transform 1000ms linear" : undefined,
        }}
      />
      <span className="relative grid place-items-center">
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">
          Release to confirm
        </span>
        <span
          className={
            currentPhase === "ready"
              ? "invisible col-start-1 row-start-1"
              : "col-start-1 row-start-1"
          }
          aria-hidden="true"
        >
          {disabled && busyLabel ? busyLabel : label}
        </span>
        {currentPhase === "ready" && (
          <span className="col-start-1 row-start-1" aria-hidden="true">
            Release to confirm
          </span>
        )}
      </span>
    </Button>
  );
}
