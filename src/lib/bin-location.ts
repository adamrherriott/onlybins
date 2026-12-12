import { z } from "zod";
import type { ModerationStatus } from "./bins";

const placeName = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((name) => !/\p{Cc}/u.test(name) && /\p{L}/u.test(name));
export const locationFields = z.object({ city: placeName, country: placeName }).strict();
export type BinLocation = z.infer<typeof locationFields>;
export const locationChange = locationFields
  .extend({
    id: z.string().uuid(),
    updatedAt: z.string().datetime({ offset: true }),
  })
  .strict();
export type LocationChange = z.infer<typeof locationChange>;

export function canEditLocation(status: ModerationStatus): status is "approved" | "pending" {
  return status === "pending" || status === "approved";
}

export function sameLocation(a: BinLocation, b: BinLocation) {
  return a.city.trim() === b.city.trim() && a.country.trim() === b.country.trim();
}
