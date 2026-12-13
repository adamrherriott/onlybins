import { supabase } from "@/integrations/supabase/client";
import { pinTable, precisePinsEnabled, type PinColumns } from "./map-pins";
import { signedUrls } from "@/lib/media";
import type { ModerationStatus } from "@/lib/bins";

export type BinRow = PinColumns & {
  id: string;
  owner_id: string;
  title: string;
  caption: string | null;
  city: string;
  country: string;
  category: string;
  image_path: string;
  moderation_status: ModerationStatus;
  created_at: string;
  updated_at: string;
};
export type BinView = BinRow & {
  imageUrl: string | undefined;
  username: string | undefined;
  displayName: string | null | undefined;
};
const cols =
  "id, owner_id, title, caption, city, country, category, image_path, moderation_status, created_at, updated_at";

async function withExtras(rows: BinRow[]): Promise<BinView[]> {
  const [urls, people] = await Promise.all([
    signedUrls(
      "bin-images",
      rows.filter((r) => r.moderation_status !== "approved").map((r) => r.image_path),
    ),
    rows.length
      ? supabase
          .from("profiles")
          .select("id, username, display_name")
          .in("id", [...new Set(rows.map((r) => r.owner_id))])
      : Promise.resolve({ data: [], error: null }),
  ]);
  const byId = new Map((people.data ?? []).map((p) => [p.id, p]));
  return rows.map((r) => ({
    ...r,
    imageUrl:
      r.moderation_status === "approved"
        ? `/api/public/bin-photo/${encodeURIComponent(r.id)}`
        : urls[r.image_path],
    username: byId.get(r.owner_id)?.username,
    displayName: byId.get(r.owner_id)?.display_name,
  }));
}
export async function listApproved(limit = 50) {
  const { data, error } = await supabase
    .from("bins")
    .select(cols)
    .eq("moderation_status", "approved")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return withExtras(data as BinRow[]);
}
export async function getBin(id: string) {
  const { data, error } = await supabase.from("bins").select(cols).eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await withExtras([data as BinRow]))[0] ?? null;
}
export async function listOwn(userId: string) {
  const table = pinTable(supabase);
  const { data, error } = await (
    precisePinsEnabled ? table.select(`${cols}, pin_longitude, pin_latitude`) : table.select(cols)
  )
    .eq("owner_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return withExtras(data as BinRow[]);
}
export async function listByStatus(status: ModerationStatus) {
  const { data, error } = await supabase
    .from("bins")
    .select(cols)
    .eq("moderation_status", status)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) throw error;
  return withExtras(data as BinRow[]);
}
