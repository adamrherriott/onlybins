import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type Profile = { id: string; username: string; display_name: string | null; avatar_url: string | null; created_at: string };
type AuthState = { user: User | null; ready: boolean; adminLoading: boolean; profile: Profile | null; isAdmin: boolean; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
      if (event === 'PASSWORD_RECOVERY') navigate({ to: '/reset-password' });
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      void router.invalidate();
      if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries();
    });
    return () => data.subscription.unsubscribe();
  }, [router, navigate, queryClient]);
  const uid = user?.id;
  const profile = useQuery({ queryKey: ['profile', uid], enabled: !!uid, queryFn: async () => {
    const { data, error } = await supabase.from('profiles').select('id, username, display_name, avatar_url, created_at').eq('id', uid!).maybeSingle();
    if (error) throw error; return data;
  } });
  const admin = useQuery({ queryKey: ['is-admin', uid], enabled: !!uid, queryFn: async () => {
    const { data, error } = await supabase.from('user_roles').select('role').eq('user_id', uid!).eq('role', 'admin').maybeSingle();
    if (error) throw error; return !!data;
  } });
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: '/auth', replace: true });
  }
  return <AuthContext.Provider value={{ user, ready, adminLoading: !!uid && admin.isPending, profile: uid ? profile.data ?? null : null, isAdmin: !!uid && !!admin.data, signOut }}>{children}</AuthContext.Provider>;
}
export function useAuth() {
  const v = useContext(AuthContext);
  if (!v) throw new Error('AuthProvider is required');
  return v;
}
