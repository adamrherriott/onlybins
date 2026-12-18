// Browser-only interaction fixture: never routed or imported by the app.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { Button } from "@/components/ui/button";
import { useSwipeCard } from "@/hooks/use-swipe-card";

export function mountSwipeFixture() {
  function Fixture() {
    const [index, setIndex] = useState(1);
    const [votes, setVotes] = useState<string[]>([]);
    const [fail, setFail] = useState(false);
    const [delay, setDelay] = useState(20);
    const swipe = useSwipeCard(
      async (decision) => {
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (fail) throw new Error("Test save failure");
        setVotes((rows) => [...rows, decision]);
      },
      () => setIndex((n) => n + 1),
      String(index),
    );
    return (
      <main className="main-content">
        <div className="voting-feed">
          <div className="voting-stage">
            <article
              ref={swipe.cardRef}
              {...swipe.handlers}
              className="photo-card voting-card"
              aria-label={`Bin ${index}`}
            >
              <div className="photo-info">
                <h2>Bin {index}</h2>
              </div>
            </article>
          </div>
          <div className="decision-bar">
            <Button disabled={swipe.busy} onClick={() => void swipe.decide("pass")}>
              Pass
            </Button>
            <Button disabled={swipe.busy} onClick={() => void swipe.decide("love")}>
              Love
            </Button>
          </div>
          <label>
            <input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} />
            Fail save
          </label>
          <label>
            Save delay
            <input
              aria-label="Save delay"
              type="number"
              value={delay}
              onChange={(e) => setDelay(Number(e.target.value))}
            />
          </label>
          <output aria-label="Votes">{votes.join(",")}</output>
          <div className="empty-state" />
          <div className="empty-state" />
          <div className="empty-state" />
        </div>
      </main>
    );
  }
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  createRoot(host).render(<Fixture />);
}
