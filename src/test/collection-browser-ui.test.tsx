import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CollectionBrowser } from "@/components/bin-collections";

vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ routesById: {} }),
  useRouterState: () => "fixture",
  Link: ({ children }: { children: React.ReactNode }) => <a href="/fixture">{children}</a>,
}));

afterEach(cleanup);

it("clears a failed collection search and returns focus to its input", () => {
  render(
    <CollectionBrowser
      bins={[{ id: "one", title: "A bin", city: "London", country: "UK", category: "recycling" }]}
    />,
  );
  const input = screen.getByRole("textbox", { name: "Search collections" });
  fireEvent.change(input, { target: { value: "unmatched" } });
  expect(screen.getByText("No matches yet. Try another search.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();
  expect(screen.getByRole("link", { name: /United Kingdom/ })).toBeInTheDocument();
});

it("does not suggest resetting a search when the dataset is empty", () => {
  render(<CollectionBrowser bins={[]} />);
  expect(screen.getByText("No collections to show yet.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
});
