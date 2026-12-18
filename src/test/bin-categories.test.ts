import { describe, expect, it } from "vitest";
import { categories, categoryLabel, validateBin } from "@/lib/bins";
import { Constants } from "@/integrations/supabase/types";

describe("Bin categories", () => {
  it("matches the database enum without omitted or duplicate categories", () => {
    const formValues = categories.map((category) => category.value);
    expect([...formValues].sort()).toEqual([...Constants.public.Enums.bin_category].sort());
    expect(new Set(formValues).size).toBe(formValues.length);
  });

  it.each(categories)("accepts the $label category in an upload", ({ value, label }) => {
    expect(
      validateBin({
        title: "Test bin",
        city: "London",
        country: "UK",
        caption: "",
        category: value,
      }),
    ).toBeNull();
    expect(categoryLabel(value)).toBe(label);
  });
});
