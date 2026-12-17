import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { hapticsEnabled, setHapticsEnabled, supportsHaptics } from "@/lib/haptics";

export function HapticPreferences() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    setAvailable(supportsHaptics());
    const refresh = () => setEnabled(hapticsEnabled());
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  return (
    <Card className="flex min-w-0 items-center justify-between gap-4 p-4 sm:px-6">
      <div className="min-w-0">
        <h2 className="font-semibold" id="haptics-title">
          Haptic feedback
        </h2>
        <p className="mt-1 text-sm text-muted-foreground" id="haptics-description">
          {available === false
            ? "Vibration feedback isn’t supported by this browser. Visual feedback still works."
            : "Feel the love with subtle vibrations for votes, uploads and achievements. This device only."}
        </p>
      </div>
      {available !== false && (
        <Switch
          aria-labelledby="haptics-title"
          aria-describedby="haptics-description"
          disabled={available === null}
          checked={enabled}
          onCheckedChange={(value) => {
            setHapticsEnabled(value);
            setEnabled(value);
          }}
        />
      )}
    </Card>
  );
}
