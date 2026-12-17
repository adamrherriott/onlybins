import { Link } from "@tanstack/react-router";
import { SlidingTabs } from "@/components/sliding-tabs";
import { Button } from "@/components/ui/button";

export type AccountSection =
  "bins" | "loved" | "bin-type" | "passport" | "communications" | "achievements";

const sections: { value: AccountSection | undefined; label: string }[] = [
  { value: undefined, label: "Account details" },
  { value: "bins", label: "My Bins" },
  { value: "loved", label: "Loved Bins" },
  { value: "bin-type", label: "My Bin Type" },
  { value: "passport", label: "Bin Passport" },
  { value: "communications", label: "Notifications" },
  { value: "achievements", label: "Achievements" },
];

export function AccountSectionTabs({ section }: { section: AccountSection | undefined }) {
  return (
    <SlidingTabs as="nav" label="My OnlyBins" selected={section} className="ob-account-tabs">
      {/* The separate decorative strips sit behind the links, never in the focus order. */}
      {[1, 2, 3].map((row) => (
        <span
          key={row}
          aria-hidden="true"
          className="ob-account-strip"
          data-row={row}
          style={{ gridRow: row }}
        />
      ))}
      {sections.map(({ value, label }) => (
        <Button key={label} asChild variant={section === value ? "default" : "outline"}>
          <Link
            to="/my-onlybins"
            search={value ? { section: value } : {}}
            activeOptions={{ exact: true }}
            resetScroll={false}
            style={{ gridArea: value ?? "account" }}
            aria-current={section === value ? "page" : undefined}
          >
            {label}
          </Link>
        </Button>
      ))}
    </SlidingTabs>
  );
}
