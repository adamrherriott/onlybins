import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/hooks/use-auth";
import { rankingMovements, rankingWindow, useRankingMotion } from "@/hooks/use-ranking-motion";
import type { User } from "@supabase/supabase-js";

const animate = vi.fn();
const cancel = vi.fn();
let reduced = false;

function Board({
  ids,
  board = "discover:weekly",
  windowKey = "week1",
  settled = true,
  owner = "alice",
  privateView = false,
}: {
  ids: string[];
  board?: string;
  windowKey?: string;
  settled?: boolean;
  owner?: string;
  privateView?: boolean;
}) {
  return (
    <AuthContext.Provider
      value={{
        user: { id: owner } as User,
        ready: true,
        adminLoading: false,
        profile: null,
        isAdmin: false,
        signOut: async () => {},
      }}
    >
      <List
        ids={ids}
        board={board}
        windowKey={windowKey}
        settled={settled}
        privateView={privateView}
      />
    </AuthContext.Provider>
  );
}
function List({
  ids,
  board,
  windowKey,
  settled,
  privateView,
}: {
  ids: string[];
  board: string;
  windowKey: string;
  settled: boolean;
  privateView: boolean;
}) {
  const list = useRankingMotion(board, windowKey, ids, settled, privateView);
  return ids.length ? (
    <ol ref={list}>
      {ids.map((id) => (
        <li key={id} data-ranking-id={id}>
          {id}
        </li>
      ))}
    </ol>
  ) : null;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  reduced = false;
  animate.mockImplementation(() => ({ cancel, onfinish: null }));
  Object.defineProperty(HTMLElement.prototype, "animate", { configurable: true, value: animate });
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: reduced,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList,
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    return { top: index * 80, height: 80 } as DOMRect;
  });
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

describe("ranking movement", () => {
  it("calculates direction and distances with unequal row heights", () => {
    expect(
      rankingMovements(
        ["a", "b", "c"],
        [
          { id: "c", top: 0, height: 100 },
          { id: "a", top: 100, height: 60 },
          { id: "b", top: 160, height: 80 },
        ],
      ),
    ).toEqual([
      { id: "c", offset: 140, entering: false },
      { id: "a", offset: -100, entering: false },
      { id: "b", offset: -100, entering: false },
    ]);
  });
  it("handles new and removed entries without recreating removed rows", () => {
    expect(
      rankingMovements(
        ["a", "b"],
        [
          { id: "new", top: 0, height: 80 },
          { id: "b", top: 80, height: 80 },
        ],
      ),
    ).toEqual([{ id: "new", offset: 0, entering: true }]);
    expect(rankingMovements([], [{ id: "new", top: 0, height: 80 }])).toEqual([]);
  });
  it("moves on a return visit once and keeps the accessible DOM in final order", () => {
    const first = render(<Board ids={["a", "b", "c"]} />);
    expect(animate).not.toHaveBeenCalled();
    first.unmount();
    const second = render(<Board ids={["c", "a", "b"]} />);
    expect(animate).toHaveBeenCalledTimes(3);
    expect(animate.mock.calls[0]?.[0][0]).toEqual({ transform: "translateY(160px)" });
    expect(animate.mock.calls[1]?.[0][0]).toEqual({ transform: "translateY(-80px)" });
    expect(Array.from(second.container.querySelectorAll("li")).map((el) => el.textContent)).toEqual(
      ["c", "a", "b"],
    );
    second.unmount();
    expect(cancel).toHaveBeenCalled();
    animate.mockClear();
    render(<Board ids={["c", "a", "b"]} />);
    expect(animate).not.toHaveBeenCalled();
  });
  it("separates accounts, rankings, sort and calendar windows", () => {
    const view = render(<Board ids={["a", "b"]} />);
    view.rerender(<Board ids={["b", "a"]} owner="bob" />);
    view.rerender(<Board ids={["b", "a"]} owner="alice" board="dating:weekly" />);
    view.rerender(<Board ids={["b", "a"]} owner="alice" board="discover:monthly" />);
    view.rerender(<Board ids={["b", "a"]} owner="alice" windowKey="week2" />);
    expect(animate).not.toHaveBeenCalled();
    expect(rankingWindow("weekly", new Date("2026-12-13T23:59:59Z"))).not.toBe(
      rankingWindow("weekly", new Date("2026-12-14T00:00:00Z")),
    );
    expect(rankingWindow("all", new Date("2026-12-14"))).toBe("all");
  });
  it("does not overwrite the last seen order with loading or fetching data", () => {
    const view = render(<Board ids={["a", "b"]} />);
    view.rerender(<Board ids={["b", "a"]} settled={false} />);
    expect(animate).not.toHaveBeenCalled();
    view.rerender(<Board ids={["b", "a"]} />);
    expect(animate).toHaveBeenCalledTimes(2);
  });
  it("honours reduced motion and records the new baseline without replaying when motion returns", () => {
    const view = render(<Board ids={["a", "b"]} />);
    reduced = true;
    view.rerender(<Board ids={["b", "a"]} />);
    expect(animate).not.toHaveBeenCalled();
    view.unmount();
    reduced = false;
    render(<Board ids={["b", "a"]} />);
    expect(animate).not.toHaveBeenCalled();
  });
  it("does not consume a changed ranking whilst the page is hidden", () => {
    const view = render(<Board ids={["a", "b"]} />);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    view.rerender(<Board ids={["b", "a"]} />);
    expect(animate).not.toHaveBeenCalled();
    view.unmount();
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    render(<Board ids={["b", "a"]} />);
    expect(animate).toHaveBeenCalledTimes(2);
  });

  it("stores admin rankings only in tab session storage", () => {
    const view = render(
      <Board ids={["a", "b"]} board="admin:users:top:lover:weekly" privateView />,
    );
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(1);
    view.unmount();
    render(<Board ids={["b", "a"]} board="admin:users:top:lover:weekly" privateView />);
    expect(animate).toHaveBeenCalledTimes(2);
    expect(localStorage.length).toBe(0);
  });

  it("clears the moving layer when animations finish", () => {
    const view = render(<Board ids={["a", "b"]} />);
    view.rerender(<Board ids={["b", "a"]} />);
    expect(view.container.querySelectorAll("[data-ranking-moving]")).toHaveLength(2);
    for (const call of animate.mock.results) call.value.onfinish?.();
    expect(view.container.querySelectorAll("[data-ranking-moving]")).toHaveLength(0);
  });

  it("leaves rankings usable when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("denied");
    });
    const view = render(<Board ids={["a", "b"]} />);
    view.rerender(<Board ids={["b", "a"]} />);
    expect(view.container.querySelector("li")?.textContent).toBe("b");
    expect(animate).not.toHaveBeenCalled();
  });
});
