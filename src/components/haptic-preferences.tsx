import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { hapticsEnabled, setHapticsEnabled, supportsHaptics, triggerHaptic } from "@/lib/haptics";

export function HapticPreferences() {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [testResult, setTestResult] = useState<boolean | null>(null);

  useEffect(() => {
    setAvailable(supportsHaptics());
    const refresh = () => {
      setEnabled(hapticsEnabled());
      setTestResult(null);
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);

  return (
    <Card className="min-w-0 space-y-3 p-4 sm:px-6">
      <div className="flex items-center justify-between gap-4">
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
              setTestResult(null);
            }}
          />
        )}
      </div>
      {available === true && (
        <div className="space-y-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!enabled}
            onClick={() => setTestResult(triggerHaptic("test"))}
          >
            Test vibration
          </Button>
          {testResult !== null && (
            <p role="status" className="text-sm text-muted-foreground">
              {testResult
                ? "Vibration requested. If you didn’t feel it, check your phone’s vibration settings or try opening OnlyBins directly in Chrome."
                : "Vibration couldn’t start. Check your browser and phone settings, or try opening OnlyBins directly in Chrome."}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
