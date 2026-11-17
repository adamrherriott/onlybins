import { createServerFn } from '@tanstack/react-start';
import { setResponseHeader } from '@tanstack/react-start/server';
import { z } from 'zod';

export const getPublicBin = createServerFn({ method: 'GET' })
  .inputValidator((input: unknown) => z.object({ id: z.string() }).parse(input))
  .handler(async ({ data }) => {
    setResponseHeader('Cache-Control', 'no-store');
    if (!z.string().uuid().safeParse(data.id).success) return null;
    const { publicBinsClient, readApprovedBin } = await import('./public-bins.server');
    const client = publicBinsClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY']);
    const bin = await readApprovedBin(client, data.id);
    if (!bin) return null;
    const { data: maker } = await client.from('profiles').select('username').eq('id', bin.owner_id).maybeSingle();
    // Never expose a signed storage URL in metadata: the photo endpoint rechecks approval on every request.
    return { id: bin.id, title: bin.title, caption: bin.caption, city: bin.city, country: bin.country,
      category: bin.category, moderation_status: bin.moderation_status, username: maker?.username };
  });