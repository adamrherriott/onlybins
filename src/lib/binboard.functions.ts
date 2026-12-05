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
    return rows.map(b => ({ id: b.bin_id, rank: Number(b.rank), title: b.title, city: b.city, country: b.country, loveCount: Number(b.love_count), imageUrl: `/api/public/bin-photo/${encodeURIComponent(b.bin_id)}?size=thumbnail` }));
  });