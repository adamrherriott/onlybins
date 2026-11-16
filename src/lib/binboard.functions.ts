import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

export const getBinboard = createServerFn({ method: 'GET' })
  .inputValidator((input: unknown) => z.object({ period: z.enum(['weekly', 'monthly', 'yearly', 'all']) }).strict().parse(input))
  .handler(async ({ data }) => {
    // Privileged aggregate only: no caller can request vote rows or voter identities.
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('binboard_loves', { _period: data.period });
    if (result.error) throw new Error('Could not load the Binboard. Please try again.');
    const rows = result.data ?? [];
    if (!rows.length) return [];
    const photos = await supabaseAdmin.storage.from('bin-images').createSignedUrls(rows.map(b => b.image_path), 3600);
    if (photos.error) throw new Error('Could not load Binboard photos. Please try again.');
    const urls = new Map((photos.data ?? []).map(p => [p.path, p.signedUrl]));
    return rows.map(b => ({ id: b.bin_id, rank: Number(b.rank), title: b.title, city: b.city, country: b.country, loveCount: Number(b.love_count), imageUrl: urls.get(b.image_path) }));
  });