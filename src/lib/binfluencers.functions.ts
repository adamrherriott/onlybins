import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

export const getBinfluencers = createServerFn({ method: 'GET' })
  .inputValidator((input: unknown) => z.object({
    period: z.enum(['weekly', 'monthly', 'yearly', 'all']),
    sort: z.enum(['loves', 'bins', 'shared', 'lover']),
  }).strict().parse(input))
  .handler(async ({ data }) => {
    try {
      const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
      const { readBinfluencers } = await import('./binfluencers.server');
      return await readBinfluencers(supabaseAdmin, data.period, data.sort);
    } catch {
      throw new Error('Could not load Binfluencers. Please try again.');
    }
  });
