import { describe, expect, it, vi } from "vitest";
import { recoverStaleChunk } from "@/lib/chunk-recovery";

const staleError = new TypeError(
  "Failed to fetch dynamically imported module: https://example.test/@oj-start/upload-old.js",
);
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
describe("stale route chunk recovery", () => {
  it("reloads the document when an outdated Upload chunk fails", () => {
    const reload = vi.fn();
    expect(recoverStaleChunk(staleError, storage(), reload, 100_000)).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
  });
  it("prevents repeated failures from causing a reload loop", () => {
    const session = storage();
    const reload = vi.fn();
    recoverStaleChunk(staleError, session, reload, 100_000);
    expect(recoverStaleChunk(staleError, session, reload, 100_001)).toBe(false);
    expect(reload).toHaveBeenCalledOnce();
  });
  it("does not reload for unrelated application errors", () => {
    const reload = vi.fn();
    expect(recoverStaleChunk(new Error("Invalid photograph"), storage(), reload, 100_000)).toBe(
      false,
    );
    expect(reload).not.toHaveBeenCalled();
  });
  it("does not auto-reload when the session guard is unavailable", () => {
    const reload = vi.fn();
    const blocked = {
      getItem: () => {
        throw new Error("Storage blocked");
      },
      setItem: vi.fn(),
    };
    expect(recoverStaleChunk(staleError, blocked, reload, 100_000)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
