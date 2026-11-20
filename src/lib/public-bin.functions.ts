import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

export const getPublicBin = createServerFn({ method: 'GET' })
  .inputValidator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    if (!z.string().uuid().safeParse(data.id).success) return null;

    const { publicBinsClient, readApprovedBin } = await import('./public-bins.server');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const client = publicBinsClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY']);
    const bin = await readApprovedBin(client, data.id);
    if (!bin) return null;

    const [makerResult, votesResult] = await Promise.all([
      client.from('profiles').select('username').eq('id', bin.owner_id).maybeSingle(),
      supabaseAdmin.from('votes').select('bin_id', { count: 'exact', head: true }).eq('bin_id', bin.id).eq('decision', 'love'),
    ]);
    if (votesResult.error) throw new Error('Could not load the bin’s Love count. Please try again.');

    // The photo endpoint checks approval on every request. Never expose individual votes or a signed storage URL.
    return {
      id: bin.id,
      title: bin.title,
      caption: bin.caption,
      city: bin.city,
      country: bin.country,
      category: bin.category,
      moderation_status: bin.moderation_status,
      username: makerResult.data?.username,
      loveCount: votesResult.count ?? 0,
    };
  });
