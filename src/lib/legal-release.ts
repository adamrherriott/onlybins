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
  status: "published",
  id: "onlybins-legal-2026-11-26",
  termsVersion: "1.2",
  privacyVersion: "1.5",
  termsSha256:
    "279325d17d06df660986f9d8560ea911e2871caf829584069b1d20a87e61b47d",
  privacySha256:
    "46be531d69eb6896e944a218eef9b53bef6b70ac9c5b9caab155a42e1df77365",
};
