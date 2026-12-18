import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { AVATAR_REFRESH_MS, avatarInitials, parseAvatarPath, avatarSignedUrl } from "@/lib/avatars";
import "./profile-avatar.css";

type Props = { username: string; path?: string | null; large?: boolean };

export function ProfileAvatar({ username, path, large = false }: Props) {
  const { user } = useAuth();
  const avatar = parseAvatarPath(path);
  const safePath = avatar?.path ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [failedPublicPath, setFailedPublicPath] = useState<string | null>(null);
  const publicUrl =
    avatar && !large && avatar.path !== failedPublicPath
      ? `/api/public/avatar/${encodeURIComponent(avatar.owner)}?v=${encodeURIComponent(avatar.filename)}`
      : undefined;
  const photo = useQuery({
    queryKey: ["avatar-photo", user?.id ?? "public", safePath],
    enabled: !!safePath && !publicUrl,
    queryFn: () => (safePath ? avatarSignedUrl(supabase, safePath) : null),
    staleTime: AVATAR_REFRESH_MS,
    gcTime: AVATAR_REFRESH_MS * 2,
    refetchInterval: AVATAR_REFRESH_MS,
    retry: 1,
  });
  const url = publicUrl ?? photo.data;
  // The adjacent username / section heading supplies the accessible description.
  return (
    <span
      className={`onlybins-user-avatar ${large ? "onlybins-user-avatar-large" : "binfluencer-avatar"}`}
      aria-hidden="true"
    >
      {url && url !== failedUrl ? (
        <img
          key={url}
          src={url}
          alt=""
          loading={large ? "eager" : "lazy"}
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
