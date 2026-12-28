import { useQuery } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { adminTimestamp } from "@/lib/admin-details";
import { Button } from "@/components/ui/button";

type Alert = {
  id: string;
  title: string;
  created_at: string;
  devices: number;
  accepted: number;
  received: number;
  displayed: number;
  pending: number;
  retrying: number;
  unsuccessful: number;
  claimed_at: string | null;
  completed_at: string | null;
  displayed_at: string | null;
};

export function AdminPushHistory({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: ["admin-push-history", userId],
    queryFn: async ({ signal }) => {
      const { data, error } = await (supabase as unknown as SupabaseClient)
        .rpc("onlybins_admin_push_history")
        .abortSignal(signal);
      if (error) throw error;
      return data as Alert[];
    },
    gcTime: 0,
    retry: false,
  });
  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Admin alert history</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
        >
          Refresh
        </Button>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Latest 200 admin alerts from the last 30 days. Provider acceptance does not guarantee
        display on a device.
      </p>
      {query.isPending && <p role="status">Loading alerts…</p>}
      {query.isError && (
        <p role="alert" className="mt-3 text-sm">
          Could not load alert history. Try refreshing.
        </p>
      )}
      {query.data?.length === 0 && <p className="mt-3 text-sm">No admin alerts yet.</p>}
      <ul className="mt-3 divide-y">
        {query.data?.map((a) => (
          <li key={a.id} className="space-y-1 py-3">
            <div className="flex flex-wrap justify-between gap-2">
              <strong>{a.title}</strong>
              <time className="text-sm text-muted-foreground" dateTime={a.created_at}>
                {adminTimestamp.format(new Date(a.created_at))}
              </time>
            </div>
            <p className="text-sm">
              {a.devices === 0
                ? "No subscribed devices"
                : `${a.displayed}/${a.devices} displayed · ${a.received} received · ${a.accepted} provider accepted`}
            </p>
            <p className="text-sm text-muted-foreground">
              {a.retrying > 0 ? `${a.retrying} retrying · ` : ""}
              {a.pending > 0 ? `${a.pending} pending · ` : ""}
              {a.unsuccessful > 0 ? `${a.unsuccessful} unsuccessful · ` : ""}
              {a.claimed_at
                ? `Last claim: ${adminTimestamp.format(new Date(a.claimed_at))}`
                : "Not dispatched"}
              {a.displayed_at
                ? ` · Last display: ${adminTimestamp.format(new Date(a.displayed_at))}`
                : ""}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
