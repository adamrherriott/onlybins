import { describe, expect, it } from "vitest";
import { missingDimensions } from "@/lib/image-schema";

describe("optional photo metadata", () => {
  it("identifies only explicit dimension schema errors", () => {
    const message = "Could not find the 'image_width' column";
    expect(missingDimensions({ code: "PGRST204", message })).toBe(true);
    expect(missingDimensions({ code: "42703", message: "bins.image_height missing" })).toBe(true);
    expect(missingDimensions({ code: "42501", message })).toBe(false);
    expect(missingDimensions({ code: "42703", message: "other column missing" })).toBe(false);
    expect(missingDimensions({ code: "", message: "network offline" })).toBe(false);
    expect(missingDimensions(null)).toBe(false);
  });
});
