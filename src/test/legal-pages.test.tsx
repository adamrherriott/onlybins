import { createHash } from "node:crypto";
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { legalDocuments, legalDocumentSnapshot } from "@/lib/legal-documents";
import { legalRelease } from "@/lib/legal-release";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@/components/onlybins", () => ({
  PageHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
import { LegalDocumentPage } from "@/components/legal-document";
afterEach(cleanup);

describe("public legal publication pages", () => {
  it("preserves the agreed launch policies rather than an older export", () => {
    const terms = legalDocumentSnapshot("terms");
    const privacy = legalDocumentSnapshot("privacy");
    expect(terms).toContain("LinkedIn and Instagram");
    expect(terms).toContain("Existing beta users");
    expect(terms).toContain("If a technical problem interrupts deletion");
    expect(privacy).toContain("30 days after resolution");
    expect(privacy).toContain("personal Gmail");
    expect(privacy).toContain("Web Analytics is switched off");
    expect(terms + privacy).not.toMatch(
      /\[(OPERATOR|CONFIRM|ADD|INSERT|VERIFY)/,
    );
  });
  it("ties the publication release to the exact complete document snapshots", () => {
    expect(legalRelease.status).toBe("published");
    expect(
      legalDocumentSnapshot("terms") + legalDocumentSnapshot("privacy"),
    ).not.toMatch(
      /Draft for review|\[PUBLICATION DATE\]|Proposed legitimate interests/,
    );
    expect(
      createHash("sha256").update(legalDocumentSnapshot("terms")).digest("hex"),
    ).toBe(legalRelease.termsSha256);
    expect(
      createHash("sha256")
        .update(legalDocumentSnapshot("privacy"))
        .digest("hex"),
    ).toBe(legalRelease.privacySha256);
  });
  it.each(["terms", "privacy"] as const)(
    "renders the entire %s publication copy",
    (document) => {
      render(<LegalDocumentPage document={document} />);
      expect(screen.queryByLabelText("Draft document")).not.toBeInTheDocument();
      for (const block of legalDocuments[document].blocks) {
        if (block.type === "table") continue;
        expect(
          screen.getByText(block.text, { exact: true }),
        ).toBeInTheDocument();
      }
      expect(
        screen.getByRole("button", { name: "Print or save a copy" }),
      ).toBeInTheDocument();
    },
  );
  it("keeps the privacy purposes table with real headings and cells", () => {
    render(<LegalDocumentPage document="privacy" />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    const table = legalDocuments.privacy.blocks.find(
      (block) => block.type === "table",
    );
    if (table?.type !== "table") throw new Error("Missing privacy table");
    expect(screen.getAllByRole("row")).toHaveLength(table.rows.length);
    for (const heading of table.rows[0] ?? [])
      expect(
        screen.getByRole("columnheader", { name: heading }),
      ).toBeInTheDocument();
  });
});
