import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReadRefreshNotice } from "@/components/read-refresh-notice";
import { CollectionSkeleton } from "@/components/page-skeletons";

afterEach(cleanup);

it("keeps the collection loading shape passive and accessible", () => {
  const { container } = render(<CollectionSkeleton />);
  expect(screen.getByRole("status")).toHaveTextContent("Finding bins in this collection");
  expect(container.querySelectorAll("[data-loading-skeleton]")).toHaveLength(1);
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.queryByRole("img")).toBeNull();
});

it("provides a single retry for a failed refresh, disabled while fetching", () => {
  const retry = vi.fn();
  const { rerender } = render(<ReadRefreshNotice onRetry={retry} fetching={false} />);
  expect(screen.getByRole("status")).toHaveTextContent("Showing the last loaded results");
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
  rerender(<ReadRefreshNotice onRetry={retry} fetching />);
  expect(screen.getByRole("button", { name: "Refreshing…" })).toBeDisabled();
});
