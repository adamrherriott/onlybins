import { useEffect, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { achievementCaption } from "@/lib/achievement-captions";
import { generateAchievementCard } from "@/lib/achievement-card";
import type { Badge } from "@/components/achievements";

export function AchievementSharing({ badge, username }: { badge: Badge; username: string }) {
  const [open, setOpen] = useState(false);
  if (!badge.earned) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="mt-2">Share badge</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle>Show off your achievement</DialogTitle>
          <DialogDescription>Share a little rubbish with the world.</DialogDescription>
        </DialogHeader>
        {open && <ShareOptions key={badge.slug + ":" + badge.earned + ":" + badge.repeat} badge={badge} username={username} />}
      </DialogContent>
    </Dialog>
  );
}

function ShareOptions({ badge, username }: { badge: Badge; username: string }) {
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);
  const caption = achievementCaption(badge);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    setCard(null);
    setError("");
    const icon = document.getElementById("badge-" + badge.slug)?.querySelector("svg");
    if (!icon) {
      setError("Badge artwork unavailable. You can still share the caption.");
      return;
    }
    void generateAchievementCard(badge, username, icon)
      .then((file) => {
        if (cancelled) return;
        url = URL.createObjectURL(file);
        setCard({ file, url });
      })
      .catch(() => {
        if (!cancelled) setError("Couldn’t create the card. Try again, or copy the caption.");
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [badge, username, attempt]);

  async function copyCaption() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(caption);
      else {
        const input = document.createElement("textarea");
        input.value = caption;
        input.style.position = "fixed";
        input.style.opacity = "0";
        // Keep the fallback inside the modal's focus trap.
        const dialog = document.querySelector('[role="dialog"]');
        (dialog ?? document.body).append(input);
        input.select();
        try {
          if (!document.execCommand("copy")) throw new Error("Copy unavailable");
        } finally {
          input.remove();
        }
      }
      setMessage("Caption copied.");
    } catch {
      setMessage("Couldn’t copy automatically. Select and copy the caption below.");
    }
  }

  async function share() {
    if (!navigator.share) {
      await copyCaption();
      return;
    }
    try {
      if (card && navigator.canShare?.({ files: [card.file] })) {
        await navigator.share({ files: [card.file], title: badge.name, text: caption });
        setMessage("");
      } else {
        await navigator.share({ title: badge.name, text: caption });
        setMessage("Caption shared. Download the card to attach it separately.");
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") return;
      setMessage("Couldn’t open the share sheet. You can download the card and copy the caption instead.");
    }
  }

  function download() {
    if (!card) return;
    const link = document.createElement("a");
    link.href = card.url;
    link.download = card.file.name;
    document.body.append(link);
    link.click();
    link.remove();
  }

  return (
    <div className="min-w-0 space-y-3">
      {card ? (
        <img src={card.url} alt={`OnlyBins achievement card: ${badge.name}`} className="mx-auto aspect-square w-full max-w-[320px] rounded-lg border object-contain" />
      ) : error ? (
        <div role="alert" className="space-y-2 text-sm">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
        </div>
      ) : (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">Preparing your wheelie good card…</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!card && !error} onClick={() => void share()}><Share2 /> Share</Button>
        <Button size="sm" variant="outline" disabled={!card} onClick={download}><Download /> Download card</Button>
        <Button size="sm" variant="outline" onClick={() => void copyCaption()}><Copy /> Copy caption</Button>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Suggested caption</span>
        <textarea className="w-full resize-y rounded-md border bg-background p-2 text-sm" rows={5} readOnly value={caption} />
      </label>
      <p role="status" className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
