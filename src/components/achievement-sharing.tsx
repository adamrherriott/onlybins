import { ConfirmationStatus } from "@/components/confirmation-feedback";
import { useConfirmationFeedback } from "@/hooks/use-confirmation-feedback";
import { useCallback, useEffect, useState } from "react";
import { Copy, Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { achievementCaption } from "@/lib/achievement-captions";
import { generateAchievementCard } from "@/lib/achievement-card";
import type { Badge } from "@/components/achievements";

export function AchievementSharing({ badge, username }: { badge: Badge; username: string }) {
  const generate = useCallback(() => {
    const icon = document.getElementById("badge-" + badge.slug)?.querySelector("svg");
    if (!icon) return Promise.reject(new Error("Badge artwork unavailable."));
    return generateAchievementCard(badge, username, icon);
  }, [badge, username]);
  if (!badge.earned) return null;
  return (
    <SocialCardSharing
      key={badge.slug + ":" + badge.earned + ":" + badge.repeat}
      name={badge.name}
      caption={achievementCaption(badge)}
      generate={generate}
      trigger="Share badge"
      heading="Show off your achievement"
    />
  );
}

type ShareProps = { name: string; caption: string; generate: () => Promise<File> };

export function SocialCardSharing({
  trigger,
  heading,
  ...props
}: ShareProps & { trigger: string; heading: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="mt-2">
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>Share a little rubbish with the world.</DialogDescription>
        </DialogHeader>
        {open && <ShareOptions {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function ShareOptions({ name, caption, generate }: ShareProps) {
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState("");
  const { feedback, confirm, report } = useConfirmationFeedback();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    setCard(null);
    setError("");
    void generate()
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
  }, [generate, attempt]);

  async function copyCaption() {
    report("");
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
      confirm("Caption copied.");
    } catch {
      report("Couldn’t copy automatically. Select and copy the caption below.");
    }
  }

  async function share() {
    if (!navigator.share) {
      await copyCaption();
      return;
    }
    report("");
    try {
      if (card && navigator.canShare?.({ files: [card.file] })) {
        await navigator.share({ files: [card.file], title: name, text: caption });
        confirm("Share handed off to your device.");
      } else {
        await navigator.share({ title: name, text: caption });
        confirm("Caption handed off to your device. Download the card to attach it separately.");
      }
    } catch (e) {
      if (e && typeof e === "object" && "name" in e && e.name === "AbortError") return;
      report(
        "Couldn’t open the share sheet. You can download the card and copy the caption instead.",
      );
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
        <img
          src={card.url}
          alt={`OnlyBins share card: ${name}`}
          className="mx-auto aspect-square w-full max-w-[320px] rounded-lg border object-contain"
        />
      ) : error ? (
        <div role="alert" className="space-y-2 text-sm">
          <p>{error}</p>
          <Button size="sm" variant="outline" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </div>
      ) : (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          Preparing your wheelie good card…
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={!card && !error} onClick={() => void share()}>
          <Share2 /> Share
        </Button>
        <Button size="sm" variant="outline" disabled={!card} onClick={download}>
          <Download /> Download card
        </Button>
        <Button size="sm" variant="outline" onClick={() => void copyCaption()}>
          <Copy /> Copy caption
        </Button>
      </div>
      <label className="block space-y-1 text-sm">
        <span className="font-medium">Suggested caption</span>
        <textarea
          className="w-full resize-y rounded-md border bg-background p-2 text-sm"
          rows={5}
          readOnly
          value={caption}
        />
      </label>
      <ConfirmationStatus {...feedback} className="text-sm text-muted-foreground" />
    </div>
  );
}
