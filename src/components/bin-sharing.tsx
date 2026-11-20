import { useState } from 'react';
import { Copy, Download, Share2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { publicBinUrl } from '@/lib/bin-sharing';
import { generateBinCard } from '@/lib/bin-card';

type ShareableBin = {
  id: string;
  title: string;
  caption?: string | null;
  username?: string | null;
  city?: string | null;
  country?: string | null;
  loveCount?: number;
};

export function BinSharing({ bin }: { bin: ShareableBin }) {
  const [message, setMessage] = useState('');
  const [cardError, setCardError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const url = publicBinUrl(bin.id);

  async function copyLink() {
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
      else {
        const input = document.createElement('textarea');
        input.value = url;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.append(input);
        input.select();
        try {
          if (!document.execCommand('copy')) throw new Error('Copy unavailable');
        } finally {
          input.remove();
        }
      }
      setMessage('Link copied');
    } catch {
      setMessage('Couldn’t copy the link. Please try again.');
    }
  }

  async function share() {
    if (!navigator.share) return copyLink();
    try {
      await navigator.share({ title: bin.title, text: bin.title, url });
      setMessage('');
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) await copyLink();
    }
  }

  async function download() {
    setDownloading(true);
    setCardError('');
    try {
      const blob = await generateBinCard(bin);
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `onlybins-${bin.id}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    } catch {
      setCardError('Couldn’t create your card. Please try Download card again. You can still share or copy the link.');
    } finally {
      setDownloading(false);
    }
  }

  return <section className="mt-8 border-t border-border pt-6" aria-labelledby="share-bin-heading">
    <h2 id="share-bin-heading" className="text-2xl">Share this bin</h2>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button onClick={() => void share()}><Share2 />Share</Button>
      <Button variant="outline" onClick={() => void copyLink()}><Copy />Copy link</Button>
      <Button variant="outline" disabled={downloading} onClick={() => void download()}>
        {downloading ? <Loader2 className="animate-spin" /> : <Download />}
        {downloading ? 'Creating card…' : 'Download card'}
      </Button>
    </div>
    <p role="status" className="mt-2 text-sm text-muted-foreground">{message}</p>
    {cardError && <p role="alert" className="mt-2 text-sm text-destructive">{cardError}</p>}
  </section>;
}
