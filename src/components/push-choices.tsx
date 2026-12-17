import { ConfirmationStatus } from "@/components/confirmation-feedback";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { engagementRpc } from "@/lib/engagement";
import { Button } from "./ui/button";

type Settings = {
  categories: string[];
  frequency: string;
  quiet_start: string | null;
  quiet_end: string | null;
  zone: string;
};
type Options = {
  options: { key: string; label: string; description: string }[];
  settings: Settings | null;
};
type DeviceOptions = { enableDevice: (() => Promise<void>) | undefined; deviceBusy: boolean };
export function PushChoices({ userId, ...device }: { userId: string } & DeviceOptions) {
  const q = useQuery({
    queryKey: ["push-choices", userId],
    queryFn: () => engagementRpc<Options>("ob_preferences"),
  });
  if (q.isPending) return <p>Loading notification choices…</p>;
  if (q.isError)
    return (
      <p role="alert">
        Couldn’t load your choices. <button onClick={() => void q.refetch()}>Try again</button>
      </p>
    );
  return <Choices key={userId} data={q.data} userId={userId} {...device} />;
}
function Choices({
  data,
  userId,
  enableDevice,
  deviceBusy,
}: { data: Options; userId: string } & DeviceOptions) {
  const p = data.settings,
    qc = useQueryClient();
  const [chosen, choose] = useState<string[]>(p?.categories ?? []),
    [frequency, setFrequency] = useState(p?.frequency ?? "weekly");
  const [quiet, setQuiet] = useState(!!p?.quiet_start),
    [from, setFrom] = useState(p?.quiet_start?.slice(0, 5) ?? "22:00"),
    [to, setTo] = useState(p?.quiet_end?.slice(0, 5) ?? "08:00");
  const [zone, setZone] = useState(
    p?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone ?? "Europe/London",
  );
  const [message, setMessage] = useState("");
  const save = useMutation({
    mutationFn: async (action: "all" | "decline" | "custom") => {
      if (action === "all" && enableDevice) await enableDevice();
      const selected =
        action === "all" ? data.options.map((o) => o.key) : action === "decline" ? [] : chosen;
      await engagementRpc("ob_save_preferences", {
        p_categories: selected,
        p_frequency: frequency,
        p_start: quiet ? from : null,
        p_end: quiet ? to : null,
        p_zone: zone,
        p_action: action,
        p_wording: "phase1-push-v2",
      });
      choose(selected);
      setMessage(
        selected.length
          ? "Your alert choices are saved for all your connected devices."
          : "Optional notifications are off.",
      );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["push-choices", userId] }),
  });
  const busy = save.isPending || deviceBusy;
  const saved = p?.categories ?? [];
  const dirty =
    chosen.length !== saved.length ||
    chosen.some((key) => !saved.includes(key)) ||
    frequency !== (p?.frequency ?? "weekly") ||
    quiet !== Boolean(p?.quiet_start) ||
    (quiet &&
      (from !== p?.quiet_start?.slice(0, 5) ||
        to !== p?.quiet_end?.slice(0, 5) ||
        zone !== p?.zone));
  const timing = frequency === "daily" ? "Daily" : "Weekly";
  return (
    <>
      <details className="notification-group">
        <summary>
          <strong>Alert types</strong>
          <small>
            {chosen.length} of {data.options.length} on
          </small>
        </summary>
        <div className="notification-panel">
          <p className="text-sm">
            Choose what OnlyBins can send across your devices. All alerts are optional.
          </p>
          <fieldset disabled={busy} className="divide-y">
            <legend className="sr-only">Optional push categories</legend>
            {data.options.map((o) => (
              <label className="notification-choice" key={o.key}>
                <span>
                  <strong>{o.label}</strong>
                  <small>{o.description}</small>
                </span>
                <input
                  type="checkbox"
                  checked={chosen.includes(o.key)}
                  onChange={(event) =>
                    choose(
                      event.target.checked
                        ? [...chosen, o.key]
                        : chosen.filter((key) => key !== o.key),
                    )
                  }
                />
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => save.mutate("all")}>
              {enableDevice ? "Enable this device and accept all " : "Accept all "}
              {data.options.length} alert types
            </Button>
            <Button variant="outline" disabled={busy} onClick={() => save.mutate("decline")}>
              Decline all
            </Button>
          </div>
        </div>
      </details>
      <details className="notification-group">
        <summary>
          <strong>Digests &amp; quiet hours</strong>
          <small>
            {timing}
            {quiet && " · quiet hours on"}
          </small>
        </summary>
        <div className="notification-panel">
          <label className="field">
            Summary frequency
            <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
            </select>
          </label>
          <label className="notification-choice">
            <span>
              <strong>Quiet hours</strong>
              <small>Pause alerts during these hours.</small>
            </span>
            <input type="checkbox" checked={quiet} onChange={(e) => setQuiet(e.target.checked)} />
          </label>
          {quiet && (
            <div className="grid min-w-0 grid-cols-2 gap-2">
              <label className="field min-w-0">
                From
                <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} />
              </label>
              <label className="field min-w-0">
                Until
                <input type="time" value={to} onChange={(e) => setTo(e.target.value)} />
              </label>
              <label className="field col-span-2">
                Time zone
                <input value={zone} onChange={(e) => setZone(e.target.value)} />
              </label>
            </div>
          )}
        </div>
      </details>
      {dirty && (
        <div className="py-3">
          <Button disabled={busy} onClick={() => save.mutate("custom")}>
            Save my choices
          </Button>
        </div>
      )}
      {(save.isError || (message && !dirty)) && (
        <ConfirmationStatus
          className="py-2 text-sm"
          message={save.isError ? save.error.message : message}
          confirmed={save.isSuccess}
          confirmationKey={save.submittedAt}
        />
      )}
    </>
  );
}
