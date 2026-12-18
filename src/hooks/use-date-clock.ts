import { useEffect, useRef, useState } from "react";
import { DATE_DURATION_MS, DATE_WARNING_SECONDS } from "@/lib/date-phrases";

function savedElapsed(key: string, token: string) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved?.token === token && Number.isFinite(saved.elapsed))
      return Math.min(DATE_DURATION_MS, Math.max(0, saved.elapsed));
  } catch {
    // Local storage is optional.
  }
  return 0;
}

/** Foreground decision time only. The parent is keyed by offer token. */
export function useDateClock(
  userId: string,
  token: string,
  running: boolean,
  onExpire: () => void,
  onWarning: () => void,
) {
  const key = "onlybins:date-clock:" + userId;
  const [initial] = useState(() => savedElapsed(key, token));
  const elapsed = useRef(initial);
  const [seconds, setSeconds] = useState(Math.ceil((DATE_DURATION_MS - initial) / 1000));
  const pairRef = useRef<HTMLDivElement>(null);
  const expireRef = useRef(onExpire);
  const warnRef = useRef(onWarning);
  const warned = useRef(initial >= DATE_DURATION_MS - DATE_WARNING_SECONDS * 1000);
  useEffect(() => {
    expireRef.current = onExpire;
    warnRef.current = onWarning;
  }, [onExpire, onWarning]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const render = () => {
      const left = Math.max(0, DATE_DURATION_MS - elapsed.current);
      const next = Math.ceil(left / 1000);
      pairRef.current?.style.setProperty(
        "--date-fill",
        String(media.matches ? next / (DATE_DURATION_MS / 1000) : left / DATE_DURATION_MS),
      );
      setSeconds(next);
      return next;
    };
    render();
    if (!running) return;
    let frame = 0;
    let last: number | null = null;
    let previousSecond = Math.ceil((DATE_DURATION_MS - elapsed.current) / 1000);
    function persist() {
      try {
        localStorage.setItem(key, JSON.stringify({ token, elapsed: elapsed.current }));
      } catch {
        // The server still owns used dates and second chances.
      }
    }
    function tick(now: number) {
      if (document.visibilityState !== "hidden") {
        if (last !== null)
          elapsed.current = Math.min(DATE_DURATION_MS, elapsed.current + Math.max(0, now - last));
        last = now;
        const seconds = render();
        if (seconds !== previousSecond) {
          previousSecond = seconds;
          persist();
        }
        if (elapsed.current >= DATE_DURATION_MS) {
          persist();
          expireRef.current();
          return;
        }
        if (!warned.current && seconds <= DATE_WARNING_SECONDS) {
          warned.current = true;
          warnRef.current();
        }
      } else {
        last = null;
      }
      frame = requestAnimationFrame(tick);
    }
    function visibility() {
      last = null;
      persist();
    }
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", persist);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [key, token, running]);
  return { seconds, pairRef, elapsed };
}
