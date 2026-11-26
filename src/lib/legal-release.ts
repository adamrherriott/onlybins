// Publish only after replacing both draft documents, their versions and hashes.
// The matching database release must also be active. Never approve placeholders.
export type LegalRelease = {
  status: "draft" | "published";
  id: string;
  termsVersion: string;
  privacyVersion: string;
  termsSha256: string;
  privacySha256: string;
};
export const legalRelease: LegalRelease = {
  status: "draft",
  id: "onlybins-legal-review-2026-11-26",
  termsVersion: "1.2-draft",
  privacyVersion: "1.4-draft",
  termsSha256:
    "7486c398f58143f691fe5a8a5bc081ae15c679ee80f29f3e2da085caa8c1e0f5",
  privacySha256:
    "ffb77b1b8ea7adb2e1e970245c35d7bd4eaddbd88785da25809c7fabafd409ff",
};
