import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getVotingQueue = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: bins, error } = await context.supabase.rpc('discover_unvoted');
    if (error) throw new Error(error.message);
    if (!bins?.length) return [];
    const [photos, people] = await Promise.all([
      context.supabase.storage.from('bin-images').createSignedUrls(bins.map(b => b.image_path), 3600),
      context.supabase.from('profiles').select('id, username').in('id', [...new Set(bins.map(b => b.owner_id))]),
    ]);
    if (photos.error) throw new Error('Could not load bin photos. Please try again.');
    if (people.error) throw new Error(people.error.message);
    const urls = new Map((photos.data ?? []).map(p => [p.path, p.signedUrl]));
    const names = new Map((people.data ?? []).map(p => [p.id, p.username]));
    return bins.map(b => ({ ...b, imageUrl: urls.get(b.image_path), username: names.get(b.owner_id) }));
  });

export const submitVote = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ binId: z.string().uuid(), decision: z.enum(['love', 'pass']) }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from('votes').insert({ bin_id: data.binId, decision: data.decision, voter_id: context.userId });
    // A retry after a lost response (or another tab) must not change the first decision.
    if (error?.code === '23505') return { status: 'already-voted' as const };
    if (error) throw new Error(error.code === '42501' ? 'This bin is no longer available for voting. Refresh Discover to continue.' : 'Your vote could not be saved. Please try again.');
    return { status: 'saved' as const };
  });