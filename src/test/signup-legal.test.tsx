import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  signUp: vi.fn(),
  signIn: vi.fn(),
  reset: vi.fn(),
  navigate: vi.fn(),
  release: {
    status: "published",
    id: "test-final-release",
    termsVersion: "1.0",
    privacyVersion: "1.2",
    termsSha256: "a".repeat(64),
    privacySha256: "b".repeat(64),
  },
}));
vi.mock("@/lib/legal-release", () => ({ legalRelease: mocks.release }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: mocks.rpc,
    auth: {
      signUp: mocks.signUp,
      signInWithPassword: mocks.signIn,
      resetPasswordForEmail: mocks.reset,
    },
  },
}));
vi.mock("@/components/onlybins", () => ({
  PageHeading: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => mocks.navigate,
}));

import { Route } from "@/routes/auth";
import {
  declarationIssue,
  matchesLegalRelease,
  registerWithLegalAgreement,
} from "@/lib/signup-legal";
const AuthPage = Route.options.component as ComponentType;
const fields = {
  email: "member@example.test",
  password: "example-password",
  username: "Member_1",
  display: "",
};
const accepted = { terms: true, adult: true };
const currentStatus = () => ({
  enabled: true,
  release_id: mocks.release.id,
  terms_version: mocks.release.termsVersion,
  privacy_version: mocks.release.privacyVersion,
  terms_sha256: mocks.release.termsSha256,
  privacy_sha256: mocks.release.privacySha256,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.release.status = "published";
  vi.spyOn(Route, "useSearch").mockReturnValue({});
  mocks.rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data: name === "username_available" ? true : currentStatus(),
      error: null,
    }),
  );
  mocks.signUp.mockResolvedValue({ data: {}, error: null });
  mocks.signIn.mockResolvedValue({ error: null });
  mocks.reset.mockResolvedValue({ error: null });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function join() {
  render(<AuthPage />);
  fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: fields.email },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: fields.password },
  });
  fireEvent.change(screen.getByLabelText("Username"), {
    target: { value: fields.username },
  });
}

describe("sign-in search parameters", () => {
  it("retains internal destinations and recognised verification notices only", () => {
    const validate = Route.options.validateSearch;
    if (typeof validate !== "function") throw new Error("Expected a search validator");
    const valid = { redirect: "/my-onlybins?section=bins", verification: "expired" };
    expect(validate(valid)).toStrictEqual(valid);
    for (const redirect of [
      undefined,
      42,
      "https://example.org",
      "//example.org",
      "/\\example.org",
      "/\t/example.org",
    ]) {
      expect(validate({ redirect, verification: "unknown" })).toStrictEqual({});
    }
  });

  it.each([{}, { redirect: "/map" }])(
    "clears an expired verification notice and preserves the current destination %j",
    (search) => {
      vi.mocked(Route.useSearch).mockReturnValue({ verification: "expired", ...search });
      render(<AuthPage />);
      fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
      expect(mocks.navigate.mock.calls[0]?.[0]).toStrictEqual({
        to: "/auth",
        search,
        replace: true,
      });
    },
  );
});

describe("signup declarations and form", () => {
  it("starts the required declarations and optional email choice unticked", () => {
    join();
    const checks = screen.getAllByRole("checkbox");
    expect(checks).toHaveLength(3);
    for (const check of checks) expect(check).not.toBeChecked();
    expect(checks.filter((check) => check.hasAttribute("required"))).toHaveLength(2);
    expect(screen.getByRole("checkbox", { name: /may email me/i })).not.toBeRequired();
    expect(
      screen.getByRole("link", {
        name: "Read the Terms of Use (opens in a new tab)",
      }),
    ).toHaveAttribute("href", "/terms");
    expect(
      screen.getByRole("link", { name: "Privacy Notice (opens in a new tab)" }),
    ).toHaveAttribute("href", "/privacy");
    expect(screen.queryByRole("checkbox", { name: /privacy|marketing/i })).not.toBeInTheDocument();
  });
  it.each([
    { terms: false, adult: false },
    { terms: true, adult: false },
    { terms: false, adult: true },
  ])("blocks direct form submission with declarations %j", async (declarations) => {
    join();
    if (declarations.terms) fireEvent.click(screen.getByLabelText("I agree to the Terms of Use."));
    if (declarations.adult)
      fireEvent.click(screen.getByLabelText("I confirm that I am 18 or over."));
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    expect(await screen.findByText(declarationIssue(declarations)!)).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("includes the versioned email choice when the member opts in", async () => {
    join();
    fireEvent.click(screen.getByLabelText("I agree to the Terms of Use."));
    fireEvent.click(screen.getByLabelText("I confirm that I am 18 or over."));
    fireEvent.click(screen.getByRole("checkbox", { name: /may email me/i }));
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    await screen.findByRole("heading", { name: "Verify your email" });
    expect(mocks.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          data: expect.objectContaining({ onlybins_email_updates: "onlybins-updates-v1" }),
        }),
      }),
    );
  });
  it("records the matching document versions only after both explicit choices", async () => {
    join();
    fireEvent.click(screen.getByLabelText("I agree to the Terms of Use."));
    fireEvent.click(screen.getByLabelText("I confirm that I am 18 or over."));
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    expect(await screen.findByRole("heading", { name: "Verify your email" })).toBeInTheDocument();
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: fields.email,
      password: fields.password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          username: "member_1",
          display_name: "",
          onlybins_legal: {
            release_id: mocks.release.id,
            terms_version: "1.0",
            privacy_version: "1.2",
            terms_accepted: true,
            age_18_confirmed: true,
          },
        },
      },
    });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to sign in" }));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });
  it("clears declarations when the signup form is left", () => {
    join();
    fireEvent.click(screen.getByLabelText("I agree to the Terms of Use."));
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    fireEvent.click(screen.getByRole("button", { name: "Create an account" }));
    expect(screen.getByLabelText("I agree to the Terms of Use.")).not.toBeChecked();
  });
  it("shows draft status and prevents registration even if the submit handler is invoked", async () => {
    mocks.release.status = "draft";
    join();
    expect(screen.getByRole("button", { name: "Create account" })).toBeDisabled();
    fireEvent.click(screen.getByLabelText("I agree to the Terms of Use."));
    fireEvent.click(screen.getByLabelText("I confirm that I am 18 or over."));
    fireEvent.submit(screen.getByRole("button", { name: "Create account" }).closest("form")!);
    expect(
      await screen.findByText(
        "New registrations will open when our Terms of Use and Privacy Notice are ready.",
      ),
    ).toBeInTheDocument();
    expect(mocks.signUp).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserves sign-in while the documents are draft", async () => {
    mocks.release.status = "draft";
    render(<AuthPage />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: fields.email },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: fields.password },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Sign in" }).closest("form")!);
    await vi.waitFor(() => expect(mocks.navigate).toHaveBeenCalledTimes(1));
    expect(mocks.signIn).toHaveBeenCalledWith({
      email: fields.email,
      password: fields.password,
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("preserves password reset without legal declarations", async () => {
    mocks.release.status = "draft";
    render(<AuthPage />);
    fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: fields.email },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Send reset link" }).closest("form")!);
    expect(
      await screen.findByText("If that email has an account, a reset link is on its way."),
    ).toBeInTheDocument();
    expect(mocks.reset).toHaveBeenCalledWith(fields.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("registration release enforcement", () => {
  it.each([
    null,
    [],
    {},
    { enabled: false },
    { ...currentStatus(), terms_version: "old" },
    { ...currentStatus(), privacy_sha256: "wrong" },
  ])("rejects missing or stale server configuration %j", async (status) => {
    mocks.rpc.mockResolvedValue({ data: status, error: null });
    await expect(registerWithLegalAgreement(fields, accepted)).rejects.toThrow(
      "Registration is temporarily unavailable",
    );
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("fails closed if the release RPC is missing or unavailable", async () => {
    mocks.rpc.mockResolvedValue({
      data: null,
      error: { message: "function not found" },
    });
    await expect(registerWithLegalAgreement(fields, accepted)).rejects.toThrow(
      "Registration is temporarily unavailable",
    );
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("checks username errors instead of continuing with an unchecked name", async () => {
    mocks.rpc.mockImplementation((name: string) =>
      Promise.resolve(
        name === "username_available"
          ? { data: null, error: {} }
          : { data: currentStatus(), error: null },
      ),
    );
    await expect(registerWithLegalAgreement(fields, accepted)).rejects.toThrow(
      "We could not check that username",
    );
    expect(mocks.signUp).not.toHaveBeenCalled();
  });
  it("keeps server signup failures visible", async () => {
    mocks.signUp.mockResolvedValue({
      error: new Error("Database rejected signup"),
    });
    await expect(registerWithLegalAgreement(fields, accepted)).rejects.toThrow(
      "Database rejected signup",
    );
  });
  it("compares both document hashes and the exact release", () => {
    expect(
      matchesLegalRelease(currentStatus(), {
        ...mocks.release,
        status: "published",
      }),
    ).toBe(true);
    expect(
      matchesLegalRelease(
        { ...currentStatus(), release_id: "old" },
        { ...mocks.release, status: "published" },
      ),
    ).toBe(false);
  });
});
