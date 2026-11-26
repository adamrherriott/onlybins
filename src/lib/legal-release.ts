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
  privacyVersion: "1.5-draft",
  termsSha256:
    "7486c398f58143f691fe5a8a5bc081ae15c679ee80f29f3e2da085caa8c1e0f5",
  privacySha256:
    "665c59a2ab66582e36ef6fbefa34d227c5d6ee185bc8f9fd58074450ba9f514d",
};
