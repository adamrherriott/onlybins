import { ConfirmationStatus } from "@/components/confirmation-feedback";
import { useConfirmationFeedback } from "@/hooks/use-confirmation-feedback";
import { useEffect, useState } from "react";
import { Copy, Download, Share2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicBinUrl } from "@/lib/bin-sharing";
import { generateBinCard, type ShareableBin } from "@/lib/bin-card";

export function BinSharing({ bin }: { bin: ShareableBin }) {
  const { feedback, confirm, report } = useConfirmationFeedback();
  const [cardError, setCardError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [shareCard, setShareCard] = useState<File | null>(null);
  const [shareReady, setShareReady] = useState(false);
  const url = publicBinUrl(bin.id);

  useEffect(() => {
    if (!navigator.share || !navigator.canShare) {
      setShareReady(true);
      return;
    }

    let cancelled = false;
    setShareReady(false);
    setShareCard(null);
    void generateBinCard(bin)
      .then((blob) => {
        const file = new File([blob], `onlybins-${bin.id}.png`, { type: "image/png" });
        if (!cancelled && navigator.canShare({ files: [file] })) setShareCard(file);
      })
      .catch(() => {
        // Link sharing remains available when the photo or card cannot be prepared.
      })
      .finally(() => {
        if (!cancelled) setShareReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [bin]);

  async function copyLink(successMessage = "Link copied"): Promise<boolean> {
    report("");
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const input = document.createElement("textarea");
        input.value = url;
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.append(input);
        input.select();
        try {
          if (!document.execCommand("copy")) throw new Error("Copy unavailable");
        } finally {
          input.remove();
        }
      }
      confirm(successMessage);
      return true;
    } catch {
      report("Couldn’t copy the link. Please try again.");
      return false;
    }
  }

  async function share() {
    if (!navigator.share) return void copyLink();
    report("");
    try {
      if (shareCard) {
        // Keep the link in the message text: some mobile targets do not handle a separate URL with files.
        await navigator.share({
          files: [shareCard],
          title: bin.title,
          text: `See this bin on OnlyBins: ${url}`,
        });
        confirm("Share handed off to your device.");
      } else {
        await navigator.share({ title: bin.title, text: bin.title, url });
        confirm("Link handed off to your device without the card.");
      }
    } catch (error) {
      if (error && typeof error === "object" && "name" in error && error.name === "AbortError")
        return;
      await copyLink("Couldn’t open the share sheet. Link copied instead.");
    }
  }

  async function download() {
    setDownloading(true);
    setCardError("");
    try {
      const blob = await generateBinCard(bin);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `onlybins-${bin.id}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch {
      setCardError(
        "Couldn’t create your card. Please try Download card again. You can still share or copy the link.",
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section className="mt-8 border-t border-border pt-6" aria-labelledby="share-bin-heading">
      <h2 id="share-bin-heading" className="text-2xl">
        Share this bin
      </h2>
      <div className="bin-share-actions mt-4 flex flex-wrap gap-2">
        <Button disabled={!shareReady} onClick={() => void share()}>
          {shareReady ? <Share2 /> : <Loader2 className="animate-spin" />}
          {shareReady ? "Share" : "Preparing card…"}
        </Button>
        <Button variant="outline" onClick={() => void copyLink()}>
          <Copy />
          Copy link
        </Button>
        <Button variant="outline" disabled={downloading} onClick={() => void download()}>
          {downloading ? <Loader2 className="animate-spin" /> : <Download />}
          {downloading ? "Creating card…" : "Download card"}
        </Button>
      </div>
      <ConfirmationStatus {...feedback} className="mt-2 text-sm text-muted-foreground" />
      {cardError && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {cardError}
        </p>
      )}
    </section>
  );
}
