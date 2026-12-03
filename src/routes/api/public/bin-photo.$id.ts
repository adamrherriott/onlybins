import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

export const Route = createFileRoute('/api/public/bin-photo/$id')({
  server: { handlers: { GET: async ({ params, request }) => {
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (!z.string().uuid().safeParse(params.id).success) return new Response(null, { status: 404, headers });
    try {
      const { publicBinsClient, readApprovedBin } = await import('@/lib/public-bins.server');
      const client = publicBinsClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY']);
      const bin = await readApprovedBin(client, params.id);
      if (!bin) return new Response(null, { status: 404, headers });
      const { readPublicBinPhoto } = await import('@/lib/public-media.server');
      const photo = await readPublicBinPhoto(client, bin.image_path);
      if (!photo) return new Response(null, { status: 404, headers });
      // Recheck visibility and identity after fetching the object.
      const current = await readApprovedBin(client, params.id);
      if (current?.image_path !== bin.image_path) {
        if (photo.body instanceof ReadableStream) await photo.body.cancel();
        return new Response(null, { status: 404, headers });
      }
      return new Response(photo.body, { headers: { ...headers, 'Content-Type': photo.contentType } });
    } catch {
      return new Response(null, { status: 503, headers });
    }
  } } },
});
