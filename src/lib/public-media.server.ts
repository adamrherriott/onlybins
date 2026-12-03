import type { SupabaseClient } from '@supabase/supabase-js';
import { getRequest } from '@tanstack/react-start/server';
import type { Database } from '@/integrations/supabase/types';

interface MediaObject {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
}

interface MediaBucket {
  get(key: string): Promise<MediaObject | null>;
}

type PublicPhoto = { body: Blob | ReadableStream<Uint8Array>; contentType: string };

export async function readPublicBinPhoto(
  client: SupabaseClient<Database>,
  path: string,
): Promise<PublicPhoto | null> {
  if (process.env['ONLYBINS_R2_READS'] === '1') {
    const request = getRequest() as Request & {
      runtime?: { cloudflare?: { env?: { ONLYBINS_MEDIA?: MediaBucket } } };
    };
    const bucket = request.runtime?.cloudflare?.env?.ONLYBINS_MEDIA;
    if (!bucket) throw new Error('OnlyBins media binding is missing.');
    const object = await bucket.get(`bin-images/${path}`);
    if (object) {
      const contentType = object.httpMetadata?.contentType ?? '';
      if (!/^image\/(jpeg|png|webp|gif|avif)$/i.test(contentType)) {
        await object.body.cancel();
        return null;
      }
      return { body: object.body, contentType };
    }
  }

  const { data, error } = await client.storage.from('bin-images').download(path);
  if (error || !data) return null;
  return { body: data, contentType: data.type || 'image/webp' };
}
