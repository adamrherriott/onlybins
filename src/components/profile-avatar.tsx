import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { supabase } from '@/integrations/supabase/client';
import {
  AVATAR_REFRESH_MS,
  avatarInitials,
  avatarPathForUser,
  avatarSignedUrl,
} from '@/lib/avatars';
import './profile-avatar.css';

type Props = { username: string; path?: string | null; large?: boolean };

export function ProfileAvatar({ username, path, large = false }: Props) {
  const { user } = useAuth();
  const safePath = avatarPathForUser(path);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [failedPublicPath, setFailedPublicPath] = useState<string | null>(null);
  const publicUrl = safePath && !large && safePath !== failedPublicPath
    ? `/api/public/avatar/${encodeURIComponent(safePath.split('/')[0])}?v=${encodeURIComponent(safePath.split('/')[1])}`
    : undefined;
  const photo = useQuery({
    queryKey: ['avatar-photo', user?.id ?? 'public', safePath],
    enabled: !!safePath && !publicUrl,
    queryFn: () => avatarSignedUrl(supabase, safePath!),
    staleTime: AVATAR_REFRESH_MS,
    gcTime: AVATAR_REFRESH_MS * 2,
    refetchInterval: AVATAR_REFRESH_MS,
    retry: 1,
  });
  const url = publicUrl ?? photo.data;
  // The adjacent username / section heading supplies the accessible description.
  return (
    <span
      className={`onlybins-user-avatar ${large ? 'onlybins-user-avatar-large' : 'binfluencer-avatar'}`}
      aria-hidden="true"
    >
      {url && url !== failedUrl ? (
        <img
          key={url}
          src={url}
          alt=""
          loading={large ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => {
            if (publicUrl) setFailedPublicPath(safePath);
            else setFailedUrl(url);
          }}
        />
      ) : (
        avatarInitials(username)
      )}
    </span>
  );
}
