import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { AdminUserDirectory } from "@/components/admin-details";

vi.mock("@/components/onlybins", () => ({
  Loading: () => null,
  ErrorState: () => null,
}));
vi.mock("@/lib/admin-details", () => ({
  adminDate: new Intl.DateTimeFormat("en-GB"),
  adminDetailsQuery: () => ({
    queryKey: ["fixture-users"],
    queryFn: async () => [
      {
        id: "fixture",
        username: "binfan",
        joined: "2026-01-01",
        verified: true,
        avatar: false,
        uploads: 12,
        votes: 34,
      },
    ],
  }),
}));

afterEach(cleanup);

it("aligns numeric columns and restores the directory after clearing a search", async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminUserDirectory userId="fixture-admin" />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole("rowheader", { name: "@binfan" })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "Uploads" })).toHaveClass("text-right");
  expect(screen.getByRole("cell", { name: "12" })).toHaveClass("text-right", "tabular-nums");
  const search = screen.getByRole("searchbox", { name: "Search by username" });
  fireEvent.change(search, { target: { value: "not-found" } });
  expect(screen.getByText("No users match that search.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(search).toHaveFocus();
  expect(search).toHaveValue("");
  expect(screen.getByRole("rowheader", { name: "@binfan" })).toBeInTheDocument();
});
