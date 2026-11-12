import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, PageHeading, StatusPill } from '@/components/onlybins';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { listOwn } from '@/lib/bins-api';
import { categoryLabel, friendlyError, pageHead } from '@/lib/bins';

export const Route = createFileRoute('/_authenticated/my-onlybins')({ head: () => pageHead('My OnlyBins', 'Your profile and your submitted bins.'), component: Mine });
function Mine() {
  const { user, profile } = useAuth();
  const qc = useQueryClient();
  const bins = useQuery({ queryKey: ['own-bins', user?.id], enabled: !!user, queryFn: () => listOwn(user!.id) });
  const [display, setDisplay] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const saveProfile = useMutation({ mutationFn: async () => { const { error } = await supabase.from('profiles').update({ display_name: (display ?? '').trim() || null }).eq('id', user!.id); if (error) throw error; }, onSuccess: () => { setMsg('Profile saved.'); void qc.invalidateQueries({ queryKey: ['profile'] }); }, onError: e => setMsg(friendlyError(e)) });
  const remove = useMutation({ mutationFn: async (b: { id: string; image_path: string }) => { const { error } = await supabase.from('bins').delete().eq('id', b.id); if (error) throw error; await supabase.storage.from('bin-images').remove([b.image_path]); }, onSuccess: () => { setMsg('Bin deleted.'); void qc.invalidateQueries({ queryKey: ['own-bins'] }); }, onError: e => setMsg(friendlyError(e)) });
  return <div className="form-layout"><PageHeading title={profile?.display_name || `@${profile?.username ?? ''}`} subtitle={profile ? `@${profile.username} · joined ${new Date(profile.created_at).toLocaleDateString()}` : 'Loading profile…'} />
    <div className="form-grid"><label className="field full">Display name<input maxLength={50} value={display ?? profile?.display_name ?? ''} onChange={e => setDisplay(e.target.value)} /></label></div>
    <div className="form-actions"><Button onClick={() => saveProfile.mutate()} disabled={saveProfile.isPending}>{saveProfile.isPending ? 'Saving…' : 'Save profile'}</Button></div>
    <p role="status" className="text-sm mt-3">{msg}</p><div className="side-rule" /><h2 className="text-2xl mb-4">Your bins</h2>
    {bins.isPending ? <Loading /> : bins.isError ? <ErrorState message={friendlyError(bins.error)} onRetry={() => void bins.refetch()} /> : !bins.data.length ? <div className="empty-state"><p>No bins yet.</p><Button asChild><Link to="/upload">Upload your first bin</Link></Button></div> :
      bins.data.map(b => <div key={b.id} className="rank-row">{b.imageUrl && <img src={b.imageUrl} alt={b.title} />}<div><h3>{b.title}</h3><p>{b.city}, {b.country} · {categoryLabel(b.category)}</p><StatusPill status={b.moderation_status} /></div><Button variant="outline" disabled={remove.isPending} onClick={() => { if (confirm('Delete this bin?')) remove.mutate(b); }}>Delete</Button></div>)}</div>;
}
