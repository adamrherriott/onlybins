import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// These RPCs live on the Phase 1 branch pending regeneration of the shared database types.
export async function engagementRpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await (supabase as unknown as SupabaseClient).rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}
export interface BattleSide {
  id: string | null;
  title: string;
  city: string | null;
  country: string | null;
  votes: number | null;
}
export interface Battle {
  id: string;
  start: string;
  end: string;
  cadence: "weekly" | "daily";
  cancelled: boolean;
  choice: string | null;
  sides: BattleSide[];
}
export function outcome(battle: Battle) {
  if (battle.cancelled) return "Battle cancelled";
  const [a, b] = battle.sides;
  if (!a || !b || a.votes === null || b.votes === null) return "Voting open";
  if (a.votes + b.votes === 0) return "No votes · no winner";
  if (a.votes === b.votes) return "A perfect match · joint champions";
  return (a.votes > b.votes ? a.title : b.title) + " wins";
}
export function remaining(end: string, now: number) {
  const minutes = Math.max(0, Math.ceil((Date.parse(end) - now) / 60000));
  if (!minutes) return "Voting closed";
  const days = Math.floor(minutes / 1440),
    hours = Math.floor((minutes % 1440) / 60);
  return days
    ? days + "d " + hours + "h left"
    : hours
      ? hours + "h " + (minutes % 60) + "m left"
      : minutes + "m left";
}
