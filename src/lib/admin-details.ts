import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type ArchivedWinner = {
  week: string;
  kind: "bin" | "binfluencer";
  name: string;
  binId: string | null;
  score: number;
  scoring?: "discover" | "combined" | "points";
  jointCount?: number;
  canSend: boolean;
  lastQueued: string | null;
  lastAccepted: string | null;
};

type SubscriberCount = { users: number; devices: number };
type AdminDetails = {
  attention: { pending: number; oldest: string | null; reports: number };
  audiences: Record<"self" | "subscribers", SubscriberCount>;
  users: {
    id: string;
    username: string | null;
    joined: string;
    verified: boolean;
    avatar: boolean;
    uploads: number;
    votes: number;
  }[];
  funnel: { registered: number; verified: number; active: number };
  winners: ArchivedWinner[];
};

export const adminDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Europe/London",
});
export const adminTimestamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/London",
});
export const winnerLabels = {
  bin: "Bin of the Week",
  binfluencer: "Binfluencer of the Week",
} as const;

export function adminDetailsQuery<T extends keyof AdminDetails>(section: T, userId: string) {
  return queryOptions({
    queryKey: ["admin-details", userId, section],
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("onlybins_admin_details", { section })
        .abortSignal(signal);
      if (error) throw error;
      return data as unknown as AdminDetails[T];
    },
    refetchInterval: 60_000,
    gcTime: 0,
    retry: false,
  });
}
