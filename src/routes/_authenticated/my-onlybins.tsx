import { AccountAgreementGate } from "@/components/account-agreement";
import { LegalLinks } from "@/components/legal-links";
import { requireCurrentAgreement } from "@/lib/account-legal";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ErrorState,
  Loading,
  PageHeading,
  StatusPill,
} from "@/components/onlybins";
import { ProfileAvatar } from "@/components/profile-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Profile } from "@/hooks/use-auth";
import { listOwn } from "@/lib/bins-api";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { prepareAvatarImage, removeAvatar, replaceAvatar } from "@/lib/avatars";

export const Route = createFileRoute("/_authenticated/my-onlybins")({
  head: () => pageHead("My OnlyBins", "Your profile and your submitted bins."),
  component: Mine,
});

function Mine() {
  const { user, profile } = useAuth();
  return (
    <MineAccount
      key={user?.id ?? "signed-out"}
      userId={user?.id ?? null}
      profile={profile}
    />
  );
}

type PhotoAction = { kind: "upload"; file: File } | { kind: "remove" };

function MineAccount({
  userId,
  profile,
}: {
  userId: string | null;
  profile: Profile | null;
}) {
  const qc = useQueryClient();
  const photoInput = useRef<HTMLInputElement>(null);
  const bins = useQuery({
    queryKey: ["own-bins", userId],
    enabled: !!userId,
    queryFn: () => listOwn(userId!),
  });
  const [display, setDisplay] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [photoMsg, setPhotoMsg] = useState("");

  const photo = useMutation({
    mutationFn: async (action: PhotoAction) => {
      if (!userId || !profile)
        throw new Error("Wait for your profile to load, then try again.");
      setPhotoMsg("");
      if (action.kind === "remove")
        return removeAvatar(supabase, userId, profile.avatar_url);
      await requireCurrentAgreement();
      const image = await prepareAvatarImage(action.file);
      return replaceAvatar(supabase, userId, profile.avatar_url, image);
    },
    onSuccess: (path, action) => {
      qc.setQueryData<Profile | null>(["profile", userId], (current) =>
        current ? { ...current, avatar_url: path } : current,
      );
      void qc.invalidateQueries({ queryKey: ["profile", userId] });
      void qc.invalidateQueries({ queryKey: ["binfluencers"] });
      setPhotoMsg(
        action.kind === "remove"
          ? "Profile picture removed."
          : "Profile picture saved.",
      );
    },
    onError: (error) =>
      setPhotoMsg(
        error instanceof Error
          ? error.message
          : "Your profile picture could not be saved. Try again.",
      ),
  });

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!userId || !profile)
        throw new Error("Your profile is still loading.");
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: (display ?? profile.display_name ?? "").trim() || null,
        })
        .eq("id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      setMsg("Profile saved.");
      void qc.invalidateQueries({ queryKey: ["profile", userId] });
    },
    onError: (error) => setMsg(friendlyError(error)),
  });
  const remove = useMutation({
    mutationFn: async (bin: { id: string; image_path: string }) => {
      const { error } = await supabase.from("bins").delete().eq("id", bin.id);
      if (error) throw error;
      await supabase.storage.from("bin-images").remove([bin.image_path]);
    },
    onSuccess: () => {
      setMsg("Bin deleted.");
      void qc.invalidateQueries({ queryKey: ["own-bins"] });
    },
    onError: (error) => setMsg(friendlyError(error)),
  });

  const photoBusy = photo.isPending;
  const hasPhoto = !!profile?.avatar_url;
  return (
    <div className="form-layout">
      <PageHeading
        title={profile?.display_name || `@${profile?.username ?? ""}`}
        subtitle={
          profile
            ? `@${profile.username} · joined ${new Date(profile.created_at).toLocaleDateString()}`
            : "Loading profile…"
        }
      />
      <AccountAgreementGate allowRead>
        <span />
      </AccountAgreementGate>
      <section aria-labelledby="support-onlybins-title" className="mb-4">
        <Card className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="support-onlybins-title" className="font-semibold">
              Help keep OnlyBins rolling <span aria-hidden="true">🗑️</span>
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              OnlyBins is free and always will be. The servers, unfortunately,
              haven’t agreed to that arrangement. If you enjoy the app, a small
              tip helps cover the running costs.
            </p>
          </div>
          <Button asChild variant="outline" className="shrink-0">
            <a
              href="https://ko-fi.com/onlybins"
              target="_blank"
              rel="noopener noreferrer"
            >
              Buy us some bin bags
              <span className="sr-only"> (opens Ko-fi in a new tab)</span>
            </a>
          </Button>
        </Card>
      </section>
      <section
        className="profile-photo-panel"
        aria-labelledby="profile-photo-title"
        aria-busy={photoBusy}
      >
        <ProfileAvatar
          username={profile?.username ?? ""}
          path={profile?.avatar_url}
          large
        />
        <div className="profile-photo-details">
          <h2 id="profile-photo-title">Profile picture</h2>
          <p id="profile-photo-help">
            JPG, PNG or WebP, up to 10 MB. We crop the centre to a square. Your
            picture can appear beside your username on Binfluencers.
          </p>
          <input
            ref={photoInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            aria-label="Upload profile picture"
            aria-describedby="profile-photo-help"
            disabled={photoBusy || !profile}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) photo.mutate({ kind: "upload", file });
            }}
          />
          <div className="profile-photo-actions">
            <Button
              type="button"
              disabled={photoBusy || !profile}
              onClick={() => photoInput.current?.click()}
            >
              {photoBusy && photo.variables?.kind === "upload"
                ? "Uploading…"
                : hasPhoto
                  ? "Change picture"
                  : "Upload picture"}
            </Button>
            {hasPhoto && (
              <Button
                type="button"
                variant="outline"
                disabled={photoBusy}
                onClick={() => photo.mutate({ kind: "remove" })}
              >
                {photoBusy && photo.variables?.kind === "remove"
                  ? "Removing…"
                  : "Remove picture"}
              </Button>
            )}
          </div>
          <p role="status" aria-live="polite">
            {photoMsg || (photoBusy ? "Saving your profile picture…" : "")}
          </p>
        </div>
      </section>
      <div className="form-grid">
        <label className="field full">
          Display name
          <input
            maxLength={50}
            value={display ?? profile?.display_name ?? ""}
            onChange={(event) => setDisplay(event.target.value)}
          />
        </label>
      </div>
      <div className="form-actions">
        <Button
          onClick={() => saveProfile.mutate()}
          disabled={saveProfile.isPending || !profile}
        >
          {saveProfile.isPending ? "Saving…" : "Save profile"}
        </Button>
      </div>
      <p role="status" className="text-sm mt-3">
        {msg}
      </p>
      <div className="side-rule" />
      <h2 className="text-2xl mb-4">Your bins</h2>
      {bins.isPending ? (
        <Loading />
      ) : bins.isError ? (
        <ErrorState
          message={friendlyError(bins.error)}
          onRetry={() => void bins.refetch()}
        />
      ) : !bins.data.length ? (
        <div className="empty-state">
          <p>No bins yet.</p>
          <Button asChild>
            <Link to="/upload">Upload your first bin</Link>
          </Button>
        </div>
      ) : (
        bins.data.map((bin) => (
          <div key={bin.id} className="rank-row">
            {bin.imageUrl && <img src={bin.imageUrl} alt={bin.title} />}
            <div>
              <h3>{bin.title}</h3>
              <p>
                {bin.city}, {bin.country} · {categoryLabel(bin.category)}
              </p>
              <StatusPill status={bin.moderation_status} />
            </div>
            <Button
              variant="outline"
              disabled={remove.isPending}
              onClick={() => {
                if (confirm("Delete this bin?")) remove.mutate(bin);
              }}
            >
              Delete
            </Button>
          </div>
        ))
      )}
      <section className="my-legal-links" aria-label="Policies and contact">
        <LegalLinks />
      </section>
    </div>
  );
}
