import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { z } from "zod";
import type { Point } from "./map-places";

// Enable the live writer only after the production database has the two pin fields.
export const precisePinsEnabled =
  import.meta.env.VITE_ONLYBINS_ISOLATED_TEST === "true" ||
  import.meta.env["VITE_ONLYBINS_PRECISE_PINS"] === "true";

export const publicPin = z
  .tuple([z.number().finite().min(-180).max(180), z.number().finite().min(-85.05112).max(85.05112)])
  .transform(([lon, lat]): Point => [Number(lon.toFixed(5)), Number(lat.toFixed(5))]);

export type PinColumns = { pin_longitude?: number | null; pin_latitude?: number | null };

// The generated production types don't yet include the optional test columns.
type Bins = Database["public"]["Tables"]["bins"];
type WithPins = Database & {
  public: { Tables: { bins: { [K in "Row" | "Insert" | "Update"]: Bins[K] & PinColumns } } };
};
export function pinTable(client: SupabaseClient<Database>) {
  return (client as unknown as SupabaseClient<WithPins>).from("bins");
}

export function readPin(row: object): Point | null {
  if (!("pin_longitude" in row && "pin_latitude" in row)) return null;
  if (row.pin_latitude == null || row.pin_longitude == null) return null;
  const result = publicPin.safeParse([row.pin_longitude, row.pin_latitude]);
  return result.success ? result.data : null;
}

export function writePin(pin: Point | null | undefined): PinColumns {
  if (!precisePinsEnabled) {
    if (pin) throw new Error("Precise pins are unavailable. Choose town only.");
    return {};
  }
  return { pin_longitude: pin?.[0] ?? null, pin_latitude: pin?.[1] ?? null };
}
