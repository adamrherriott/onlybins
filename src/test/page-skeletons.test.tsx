import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  AchievementsSkeleton,
  BinProfileSkeleton,
  BoardTabsSkeleton,
  DatingSkeleton,
  DiscoverSkeleton,
  PublicDiscoverSkeleton,
  RankingSkeleton,
} from "@/components/page-skeletons";

afterEach(cleanup);
describe("OnlyBins initial loading skeletons", () => {
  it.each([
    ["Discover", <DiscoverSkeleton />, "Finding your next bin…"],
    ["Public Discover", <PublicDiscoverSkeleton />, "Finding bins…"],
    ["Speed Dating", <DatingSkeleton />, "Finding your dates…"],
    ["Public dates", <DatingSkeleton publicView />, "Finding your dates…"],
    ["Bin profile", <BinProfileSkeleton />, "Loading bin profile…"],
    ["Binboard", <RankingSkeleton />, "Finding the most-loved bins…"],
    ["Binfluencers", <RankingSkeleton people stats={3} />, "Finding the most-loved bins…"],
    ["Achievements", <AchievementsSkeleton />, "Loading badges…"],
  ] as const)(
    "%s announces loading and cannot be mistaken for real content",
    (_, element, label) => {
      const { container } = render(element);
      expect(screen.getByRole("status")).toHaveTextContent(label);
      expect(container.querySelector(".ob-loading-shape")).toHaveAttribute("aria-hidden", "true");
      expect(container.querySelectorAll(".ob-skeleton").length).toBeGreaterThan(0);
      expect(container.querySelector("button, a, input, img, [tabindex]")).toBeNull();
    },
  );
  it("reserves the original image proportion when opening a profile from Discover", () => {
    const { container } = render(<BinProfileSkeleton width={800} height={600} />);
    expect(
      container
        .querySelector<HTMLElement>(".ob-profile-photo-skeleton")
        ?.style.getPropertyValue("--ob-profile-aspect"),
    ).toBe("800 / 600");
  });
  it("reserves exactly two aligned cards whilst finding a date", () => {
    const { container } = render(<DatingSkeleton />);
    expect(container.querySelectorAll(".date-pair .date-card")).toHaveLength(2);
  });
  it("keeps two-column ranking tabs as four passive placeholders on compact screens", () => {
    const { container } = render(<BoardTabsSkeleton columns={2} />);
    const tabs = container.querySelector<HTMLElement>(".ob-tab-skeleton");
    expect(tabs?.style.getPropertyValue("--ob-tab-columns")).toBe("2");
    expect(tabs).toHaveClass("ob-tabs-two-rows");
    expect(tabs?.querySelectorAll(".ob-skeleton")).toHaveLength(4);
    expect(tabs).toHaveAttribute("aria-hidden", "true");
  });
});
