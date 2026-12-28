import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

const previewUrl = "https://kblmoatoltkyqwkbhryp.supabase.co";
const token = "d1476d3e-b251-4645-a420-828d2f58616d";
const source = readFileSync(resolve("supabase/functions/preview-test-push/index.ts"), "utf8");
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function setup(url = previewUrl) {
  const deliver = vi.fn().mockResolvedValue("accepted");
  const rpc = vi.fn(async (name: string) => {
    if (name === "ob_preview_vapid") return { data: { privateKey: "test" }, error: null };
    if (name === "onlybins_queue_push") return { data: token, error: null };
    return { error: null };
  });
  const update = vi.fn();
  const from = vi.fn((table: string) => {
    if (table === "push_subscriptions") {
      return { select: () => ({ eq: async () => ({ count: 1, error: null }) }) };
    }
    const chain = {
      update: (value: unknown) => {
        update(table, value);
        return chain;
      },
      eq: () => chain,
      select: () =>
        table === "push_campaigns"
          ? { single: async () => ({ data: { id: token }, error: null }) }
          : Promise.resolve({
              data: [{ subscription_id: "test-device", receipt_token: token }],
              error: null,
            }),
    };
    return chain;
  });
  const createClient = vi.fn((_url: string, key: string) =>
    key === "service"
      ? { rpc, from }
      : {
          auth: {
            getUser: async () => ({
              data: { user: { id: "test-admin", email_confirmed_at: true } },
            }),
          },
          rpc: async () => ({ data: true, error: null }),
        },
  );
  let handler: (request: Request) => Promise<Response> = async () => new Response(null);
  runInNewContext(compiled, {
    exports: {},
    require: (name: string) =>
      name === "@supabase/supabase-js" ? { createClient } : { deliverPush: deliver },
    Deno: {
      env: {
        get: (name: string) =>
          new Map([
            ["SUPABASE_URL", url],
            ["SUPABASE_SERVICE_ROLE_KEY", "service"],
            ["SUPABASE_ANON_KEY", "anon"],
          ]).get(name),
      },
      serve: (callback: typeof handler) => {
        handler = callback;
      },
    },
    crypto: { randomUUID: () => token },
    Request,
    Response,
  });
  const post = (body: unknown, authenticated = false) =>
    handler(
      new Request(previewUrl, {
        method: "POST",
        body: JSON.stringify(body),
        headers: authenticated ? { Authorization: "Bearer test" } : {},
      }),
    );
  return { post, rpc, from, deliver, createClient, update };
}

describe("isolated preview admin push receipts", () => {
  it("rejects requests in any other project before accessing a database", async () => {
    const p = setup("https://other.supabase.co");
    expect((await p.post({ operation: "receipt", token, displayed: true })).status).toBe(403);
    expect(p.createClient).not.toHaveBeenCalled();
  });

  it("accepts only a strict receipt capability without allowing anonymous sends", async () => {
    const p = setup();
    expect((await p.post({ operation: "receipt", token, displayed: true })).status).toBe(200);
    expect(p.rpc).toHaveBeenCalledWith("onlybins_admin_push_receipt", { token, displayed: true });
    expect(
      (await p.post({ operation: "receipt", token, displayed: true, title: "x" })).status,
    ).toBe(400);
    expect((await p.post({ title: "x", body: "x", path: "/" })).status).toBe(403);
    expect(p.from).not.toHaveBeenCalled();
    expect(p.deliver).not.toHaveBeenCalled();
  });

  it("uses only the authenticated administrator's self audience and embeds its receipt", async () => {
    const p = setup();
    expect((await p.post({ title: "Test", body: "Self-test", path: "/map" }, true)).status).toBe(
      200,
    );
    expect(p.rpc).toHaveBeenCalledWith(
      "onlybins_queue_push",
      expect.objectContaining({ sender: "test-admin", audience: "self" }),
    );
    expect(p.update).toHaveBeenCalledWith("push_campaigns", { admins_only: true });
    expect(p.deliver).toHaveBeenCalledWith(
      expect.anything(),
      "test-device",
      expect.stringContaining(`"receipt":"${token}"`),
      expect.anything(),
      true,
      token,
    );
    expect(p.rpc).toHaveBeenCalledWith("onlybins_finish_push_batch", {
      batch: token,
      results: [{ subscription_id: "test-device", state: "accepted" }],
    });
  });
});
