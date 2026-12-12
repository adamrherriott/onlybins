import { describe, expect, it } from "vitest";
import { avatarInitials, avatarPathForUser, parseAvatarPath } from "@/lib/avatars";

const owner = "366ecc23-487e-4ff2-aab9-823b602ba972";
const path = `${owner}/avatar-01.webp`;

describe("profile photos", () => {
  it("uses the validated owner and file for both public and signed photos", () => {
    expect(parseAvatarPath(path)).toEqual({ owner, filename: "avatar-01.webp", path });
    expect(avatarPathForUser(path, owner)).toBe(path);
    expect(avatarPathForUser(path, "38541883-e727-452f-b3ac-584f71a633a4")).toBeNull();
  });

  it("rejects missing, malformed or nested paths", () => {
    for (const value of [
      null,
      undefined,
      "",
      owner,
      "test/avatar.jpg",
      `${owner}/`,
      `${owner}/file.jpg/`,
      `${owner}/../file.jpg`,
      `${owner}/a..jpg`,
      `${owner}/file.svg`,
      "https://example.org/test.jpg",
    ]) {
      expect(parseAvatarPath(value)).toBeNull();
      expect(avatarPathForUser(value)).toBeNull();
    }
  });

  it("shows useful initials for short names and a fallback for blank ones", () => {
    expect(avatarInitials("   _- ")).toBe("?");
    expect(avatarInitials("q")).toBe("Q");
    expect(avatarInitials("binlover")).toBe("BI");
    expect(avatarInitials(" Bin_lover-123 ")).toBe("BL");
    expect(avatarInitials("🗑bin")).toBe("🗑B");
  });
});
