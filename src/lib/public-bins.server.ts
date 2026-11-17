import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';

// Each caller reads runtime configuration inside its server handler.
export function publicBinsClient(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error('Could not load this bin. Please try again.');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}

export async function readApprovedBin(client: ReturnType<typeof publicBinsClient>, id: string) {
  const { data, error } = await client.from('bins')
    .select('id, owner_id, title, caption, city, country, category, image_path, moderation_status')
    .eq('id', id).eq('moderation_status', 'approved').maybeSingle();
  if (error) throw new Error('Could not load this bin. Please try again.');
  return data;
}