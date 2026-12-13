import { useEffect, useState } from "react";

// Keep the input mode on the container that survives the globe/street switch.
// Touch panning can leave :focus-visible set on the focused map in Chrome.
export function useMapFocus() {
  const [pointer, setPointer] = useState(false);
  useEffect(() => {
    if (!pointer) return;
    // Tab can enter the map from a control outside it.
    const restore = () => setPointer(false);
    document.addEventListener("keydown", restore, true);
    return () => document.removeEventListener("keydown", restore, true);
  }, [pointer]);

  const markPointer = () => setPointer(true);
  return {
    "data-map-pointer": pointer || undefined,
    onPointerDownCapture: markPointer,
    onWheelCapture: markPointer,
  };
}
