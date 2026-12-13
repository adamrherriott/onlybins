import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

export const getPublicBin = createServerFn({ method: 'GET' })
  .validator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    if (!z.string().uuid().safeParse(data.id).success) return null;

    const { publicBinsClient, readApprovedBin } = await import('./public-bins.server');
    const client = publicBinsClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY']);
    const bin = await readApprovedBin(client, data.id);
    if (!bin) return null;

    const { publicRankings } = await import('./public-rankings.server');
    const [makerResult, loveCount] = await Promise.all([
      client.from('profiles').select('username').eq('id', bin.owner_id).maybeSingle(),
      publicRankings().loveCount(bin.id),
    ]);

    // The photo endpoint checks approval on every request. Never expose individual votes or a signed storage URL.
    return {
      id: bin.id,
      title: bin.title,
      caption: bin.caption,
      city: bin.city,
      country: bin.country,
      category: bin.category,
      moderation_status: bin.moderation_status,
      username: makerResult.data?.username ?? null,
      loveCount,
    };
  });
