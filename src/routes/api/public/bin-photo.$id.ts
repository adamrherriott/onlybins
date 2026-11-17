import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';

export const Route = createFileRoute('/api/public/bin-photo/$id')({
  server: { handlers: { GET: async ({ params }) => {
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (!z.string().uuid().safeParse(params.id).success) return new Response(null, { status: 404, headers });
    try {
      const { publicBinsClient, readApprovedBin } = await import('@/lib/public-bins.server');
      const client = publicBinsClient(process.env['SUPABASE_URL'], process.env['SUPABASE_PUBLISHABLE_KEY']);
      const bin = await readApprovedBin(client, params.id);
      if (!bin) return new Response(null, { status: 404, headers });
      const storage = client.storage.from('bin-images');
      // Transform when the existing storage plan supports it; original uploads are already capped at 2000px.
      let photo = await storage.download(bin.image_path, { transform: { width: 1200, height: 630, resize: 'contain', quality: 80 } });
      if (photo.error) photo = await storage.download(bin.image_path);
      if (photo.error || !photo.data) return new Response(null, { status: 404, headers });
      // Check again after the storage fetch, covering moderation changes during download.
      if (!await readApprovedBin(client, params.id)) return new Response(null, { status: 404, headers });
      return new Response(photo.data, { headers: { ...headers, 'Content-Type': photo.data.type || 'image/webp' } });
    } catch {
      return new Response(null, { status: 503, headers });
    }
  } } },
});