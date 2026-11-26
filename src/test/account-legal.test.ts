import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  release: {
    status: "published",
    id: "release-1",
    termsVersion: "1.2",
    privacyVersion: "1.4",
    termsSha256: "a".repeat(64),
    privacySha256: "b".repeat(64),
  },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { rpc: mocks.rpc },
}));
vi.mock("@/lib/legal-release", () => ({ legalRelease: mocks.release }));
import {
  acceptCurrentAgreement,
  hasCurrentAgreement,
  readOwnAgreement,
  requireCurrentAgreement,
} from "@/lib/account-legal";
const status = () => ({
  enabled: true,
  release_id: mocks.release.id,
  terms_version: mocks.release.termsVersion,
  privacy_version: mocks.release.privacyVersion,
  terms_sha256: mocks.release.termsSha256,
  privacy_sha256: mocks.release.privacySha256,
  accepted: true,
});
beforeEach(() => {
  vi.clearAllMocks();
  mocks.release.status = "published";
});
describe("existing-member agreement", () => {
  it("requires a real acceptance for the matching release", () => {
    expect(hasCurrentAgreement(status())).toBe(true);
    for (const v of [
      null,
      undefined,
      {},
      { ...status(), accepted: false },
      { ...status(), accepted: "true" },
      { ...status(), release_id: "old" },
      { ...status(), privacy_sha256: "old" },
    ])
      expect(hasCurrentAgreement(v)).toBe(false);
  });
  it("rejects unchecked declarations before making a request", async () => {
    await expect(
      acceptCurrentAgreement({ terms: false, adult: true }),
    ).rejects.toThrow("agree");
    await expect(
      acceptCurrentAgreement({ terms: true, adult: false }),
    ).rejects.toThrow("18");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("cannot submit a draft release", async () => {
    mocks.release.status = "draft";
    await expect(
      acceptCurrentAgreement({ terms: true, adult: true }),
    ).rejects.toThrow("prepared");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("sends exact versions and hashes, without a user ID or client timestamp", async () => {
    mocks.rpc.mockResolvedValue({ data: status(), error: null });
    await expect(
      acceptCurrentAgreement({ terms: true, adult: true }),
    ).resolves.toEqual(status());
    expect(mocks.rpc).toHaveBeenCalledWith("onlybins_accept_current_legal", {
      _release_id: "release-1",
      _terms_version: "1.2",
      _privacy_version: "1.4",
      _terms_sha256: "a".repeat(64),
      _privacy_sha256: "b".repeat(64),
      _terms_accepted: true,
      _age_18_confirmed: true,
    });
  });
  it("never reports success on an error or stale release", async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: null, error: { message: "denied" } })
      .mockResolvedValueOnce({
        data: { ...status(), release_id: "old" },
        error: null,
      });
    await expect(
      acceptCurrentAgreement({ terms: true, adult: true }),
    ).rejects.toThrow("could not record");
    await expect(
      acceptCurrentAgreement({ terms: true, adult: true }),
    ).rejects.toThrow("could not record");
  });
  it("keeps checks fail-closed before a profile photo upload", async () => {
    mocks.rpc
      .mockResolvedValueOnce({ data: status(), error: null })
      .mockResolvedValueOnce({
        data: { ...status(), accepted: false },
        error: null,
      })
      .mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    await expect(requireCurrentAgreement()).resolves.toBeUndefined();
    await expect(requireCurrentAgreement()).rejects.toThrow("before uploading");
    await expect(readOwnAgreement()).rejects.toThrow("could not check");
  });
});
