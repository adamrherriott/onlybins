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
      const storage = client.storage.from('bin-images');
      const photo = await storage.download(bin.image_path);
      if (photo.error || !photo.data) return new Response(null, { status: 404, headers });
      let body = photo.data;
      if (new URL(request.url).searchParams.get('full') !== '1') {
        const { previewPhoto } = await import('@/lib/preview-photo.server');
        body = await previewPhoto(body);
      }
      // Check again after the storage fetch, covering moderation changes during download.
      if (!await readApprovedBin(client, params.id)) return new Response(null, { status: 404, headers });
      return new Response(body, { headers: { ...headers, 'Content-Type': body.type || 'image/webp' } });
    } catch {
      return new Response(null, { status: 503, headers });
    }
  } } },
});