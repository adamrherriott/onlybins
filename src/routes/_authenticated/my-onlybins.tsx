import { PhotoImage } from "@/components/photo-image";
import { BinProfileLink } from "@/components/bin-profile-link";
import { ConfirmationStatus } from "@/components/confirmation-feedback";
import { AccountSectionTabs, type AccountSection } from "@/components/account-section-tabs";
import { BadgeCollection } from "@/components/achievements";
import { LoveBook } from "@/components/love-book";
import { MyBinType } from "@/components/my-bin-type";
import { BinPassport } from "@/components/bin-passport";
import { CommunicationPreferences } from "@/components/communication-preferences";
import { HapticPreferences } from "@/components/haptic-preferences";
import { AccountAgreementGate } from "@/components/account-agreement";
import { LegalLinks } from "@/components/legal-links";
import { requireCurrentAgreement } from "@/lib/account-legal";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { HoldToConfirm } from "@/components/hold-to-confirm";
import { Card } from "@/components/ui/card";
import { ErrorState, Loading, PageHeading, StatusPill } from "@/components/onlybins";
import { ProfileAvatar } from "@/components/profile-avatar";
import { supabase } from "@/integrations/supabase/client";
import { useReflowMotion } from "@/hooks/use-reflow-motion";
import { useAuth, type Profile } from "@/hooks/use-auth";
import { MapPin, MapPinOff } from "lucide-react";
import { readPin } from "@/lib/map-pins";
import { canEditLocation } from "@/lib/bin-location";
import { updateBinLocation } from "@/lib/bin-location.functions";
import { listOwn, type BinView } from "@/lib/bins-api";
import { categoryLabel, friendlyError, pageHead } from "@/lib/bins";
import { deleteOwnBin } from "@/lib/bin-media.functions";
import { prepareAvatarImage } from "@/lib/avatars";
import { changeAvatar } from "@/lib/avatar-media.functions";

const LocationEditor = lazy(() => import("@/components/location-editor"));

export const Route = createFileRoute("/_authenticated/my-onlybins")({
  head: () => pageHead("My OnlyBins", "Your profile and your submitted bins.", { noindex: true }),
  validateSearch: (search: Record<string, unknown>): { section?: AccountSection } => {
    const section = search["section"];
    return section === "bins" ||
      section === "loved" ||
      section === "bin-type" ||
      section === "passport" ||
      section === "communications" ||
      section === "achievements"
      ? { section }
      : {};
  },
  component: Mine,
});

function Mine() {
  const { user, profile } = useAuth();
  const { section } = Route.useSearch();
  return (
    <MineAccount
      key={user?.id ?? "signed-out"}
      userId={user?.id ?? null}
      profile={profile}
      email={user?.email ?? ""}
      section={section}
    />
  );
}

type PhotoAction = { kind: "upload"; file: File } | { kind: "remove" };

function MineAccount({
  userId,
  profile,
  email,
  section,
}: {
  userId: string | null;
  profile: Profile | null;
  email: string;
  section: AccountSection | undefined;
}) {
  const qc = useQueryClient();
  const photoInput = useRef<HTMLInputElement>(null);
  const [display, setDisplay] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const [photoMsg, setPhotoMsg] = useState("");

  const photo = useMutation({
    mutationFn: async (action: PhotoAction) => {
      if (!userId || !profile) throw new Error("Wait for your profile to load, then try again.");
      setPhotoMsg("");
      const data = new FormData();
      data.set("action", action.kind);
      if (profile.avatar_url) data.set("previousPath", profile.avatar_url);
      if (action.kind === "upload") {
        await requireCurrentAgreement();
        data.set("photo", await prepareAvatarImage(action.file), "avatar.jpg");
      }
      return changeAvatar({ data });
    },
    onSuccess: (path, action) => {
      qc.setQueryData<Profile | null>(["profile", userId], (current) =>
        current ? { ...current, avatar_url: path } : current,
      );
      void qc.invalidateQueries({ queryKey: ["profile", userId] });
      void qc.invalidateQueries({ queryKey: ["binfluencers"] });
      setPhotoMsg(action.kind === "remove" ? "Profile picture removed." : "Profile picture saved.");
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
      if (!userId || !profile) throw new Error("Your profile is still loading.");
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
  const [newEmail, setNewEmail] = useState("");
  const emailChange = useMutation({
    mutationFn: async (address: string) => {
      const { error } = await supabase.auth.updateUser(
        { email: address },
        { emailRedirectTo: window.location.origin },
      );
      if (error) throw error;
    },
    onSuccess: () => setNewEmail(""),
  });
  const passwordReset = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("/reset-password", window.location.origin).href,
      });
      if (error) throw error;
    },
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
      <AccountSectionTabs section={section} />
      {section === "achievements" ? (
        profile && <BadgeCollection username={profile.username} />
      ) : section === "bins" ? (
        userId && <MyBins userId={userId} />
      ) : section === "loved" ? (
        userId && <LoveBook userId={userId} />
      ) : section === "bin-type" ? (
        userId && profile && <MyBinType userId={userId} username={profile.username} />
      ) : section === "passport" ? (
        profile && <BinPassport username={profile.username} own />
      ) : section === "communications" ? (
        userId && (
          <div className="space-y-4">
            <CommunicationPreferences userId={userId} />
            <HapticPreferences />
          </div>
        )
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="support-onlybins-title" className="mb-4">
            <Card className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="support-onlybins-title" className="font-semibold">
                  Help keep OnlyBins rolling <span aria-hidden="true">🗑️</span>
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  OnlyBins is free and always will be. The servers, unfortunately, haven’t agreed to
                  that arrangement. If you enjoy the app, a small tip helps cover the running costs.
                </p>
              </div>
              <Button asChild variant="outline" className="shrink-0">
                <a href="https://ko-fi.com/onlybins" target="_blank" rel="noopener noreferrer">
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
              path={profile?.avatar_url ?? null}
              large
            />
            <div className="profile-photo-details">
              <h2 id="profile-photo-title">Profile picture</h2>
              <p id="profile-photo-help">
                JPG, PNG or WebP, up to 10 MB. We crop the centre to a square. Your picture can
                appear beside your username on Binfluencers.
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
              <ConfirmationStatus
                message={photoMsg || (photoBusy ? "Saving your profile picture…" : "")}
                confirmed={photo.isSuccess}
                confirmationKey={photo.submittedAt}
              />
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
          <ConfirmationStatus
            message={saveProfile.isPending ? "" : msg}
            confirmed={saveProfile.isSuccess}
            confirmationKey={saveProfile.submittedAt}
            className="text-sm mt-3"
          />
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              emailChange.mutate(newEmail.trim());
            }}
          >
            <h2 className="text-xl font-semibold">Email address</h2>
            <p className="text-sm">Current email: {email || "Unavailable"}</p>
            <label className="field full">
              New email address
              <input
                type="email"
                autoComplete="email"
                required
                value={newEmail}
                onChange={(event) => {
                  emailChange.reset();
                  setNewEmail(event.target.value);
                }}
                disabled={emailChange.isPending}
              />
            </label>
            <Button
              type="submit"
              disabled={
                !email ||
                emailChange.isPending ||
                !newEmail.trim() ||
                newEmail.trim().toLowerCase() === email.toLowerCase()
              }
            >
              {emailChange.isPending ? "Sending…" : "Change email address"}
            </Button>
            <p role="status" className="text-sm">
              {emailChange.isError && friendlyError(emailChange.error)}
              {emailChange.isSuccess &&
                "Follow the confirmation emails we send to complete your email change. Check both inboxes."}
            </p>
          </form>
          <section className="space-y-3" aria-labelledby="password-title">
            <h2 id="password-title" className="text-xl font-semibold">
              Password
            </h2>
            <Button
              type="button"
              variant="outline"
              disabled={!email || passwordReset.isPending}
              onClick={() => passwordReset.mutate()}
            >
              {passwordReset.isPending ? "Sending…" : "Send password reset link"}
            </Button>
            <p role="status" className="text-sm">
              {passwordReset.isError && friendlyError(passwordReset.error)}
              {passwordReset.isSuccess && "Check your inbox for a link to choose a new password."}
            </p>
          </section>
        </div>
      )}
      <section className="my-legal-links" aria-label="Policies and contact">
        <LegalLinks />
      </section>
    </div>
  );
}

function MyBins({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [editing, setEditing] = useState<BinView | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const bins = useQuery({
    queryKey: ["own-bins", userId],
    queryFn: () => listOwn(userId),
  });
  const reflow = useReflowMotion<HTMLUListElement>((bins.data ?? []).map((bin) => bin.id));
  const title = useRef<HTMLHeadingElement>(null);
  const cancelDelete = useRef<HTMLButtonElement>(null);
  const restoreDelete = useRef<string | null>(null);
  const findRow = (id: string) =>
    Array.from(reflow.root.current?.children ?? []).find(
      (node) => (node as HTMLElement).dataset["reflowId"] === id,
    );
  useLayoutEffect(() => {
    if (selected) cancelDelete.current?.focus({ preventScroll: true });
    else if (restoreDelete.current) {
      const row = Array.from(reflow.root.current?.children ?? []).find(
        (node) => (node as HTMLElement).dataset["reflowId"] === restoreDelete.current,
      );
      row
        ?.querySelector<HTMLButtonElement>("[data-delete-trigger]")
        ?.focus({ preventScroll: true });
      restoreDelete.current = null;
    }
  }, [selected, reflow.root]);
  const eligible = (bins.data ?? []).filter(
    (bin) => bin.owner_id === userId && canEditLocation(bin.moderation_status),
  );
  const mapped = useQuery({
    queryKey: [
      "own-map-pins",
      userId,
      eligible.map(({ id, city, country }) => [id, city, country]),
    ],
    enabled: eligible.length > 0,
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => {
      const { locateBins } = await import("@/lib/map-places");
      const { places } = await locateBins(eligible);
      return places.flatMap((place) => place.bins.map((bin) => bin.id));
    },
  });
  const remove = useMutation({
    mutationFn: (bin: { id: string }) => deleteOwnBin({ data: bin.id }),
    onSuccess: (_, bin) => {
      // A resolved server deletion (including a photo-cleanup warning) confirms the
      // database row is gone. Never remove or animate a card on request/failed mutation.
      const row = findRow(bin.id);
      reflow.capture(
        (bins.data ?? []).filter((entry) => entry.id !== bin.id).map((entry) => entry.id),
      );
      if (
        row &&
        (row.contains(document.activeElement) || document.activeElement === document.body)
      ) {
        const neighbour = row.nextElementSibling ?? row.previousElementSibling;
        const next = neighbour?.querySelector<HTMLAnchorElement>("a[href]");
        (next ?? title.current)?.focus({ preventScroll: !!next });
      }
      qc.setQueryData<BinView[]>(["own-bins", userId], (current) =>
        current?.filter((entry) => entry.id !== bin.id),
      );
      setSelected(null);
      void qc.invalidateQueries({ queryKey: ["own-bins", userId] });
      void qc.invalidateQueries({ queryKey: ["bin", bin.id] });
      void qc.invalidateQueries({ queryKey: ["public-bin", bin.id] });
      void qc.invalidateQueries({ queryKey: ["discover-voting"] });
      void qc.invalidateQueries({ queryKey: ["binboard"] });
      void qc.invalidateQueries({ queryKey: ["binfluencers"] });
      void router.invalidate();
    },
  });

  return (
    <section aria-labelledby="my-bins-title" className="space-y-4">
      <h2 id="my-bins-title" ref={title} tabIndex={-1} className="text-2xl">
        My Bins
      </h2>
      <p role="status" className="text-sm">
        {remove.isError && friendlyError(remove.error)}
        {remove.isSuccess &&
          (remove.data
            ? "Bin deleted."
            : "Bin deleted. The photo could not be removed from storage.")}
      </p>
      {bins.isPending ? (
        <Loading />
      ) : bins.isError ? (
        <ErrorState message={friendlyError(bins.error)} onRetry={() => void bins.refetch()} />
      ) : !bins.data.length ? (
        <div className="empty-state">
          <h2>Don’t be shy.</h2>
          <p>Send us your first bin pic. Your collection is empty for now.</p>
          <Button asChild>
            <Link to="/upload">Upload your first bin</Link>
          </Button>
        </div>
      ) : (
        <ul ref={reflow.root} className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2">
          {bins.data.map((bin) => (
            <li key={bin.id} data-reflow-id={bin.id}>
              <Card className="h-full overflow-hidden">
                <BinProfileLink
                  source="my-bins"
                  to="/bin/$id"
                  params={{ id: bin.id }}
                  className="block"
                >
                  {bin.imageUrl && (
                    <PhotoImage
                      src={bin.imageUrl}
                      alt=""
                      loading="lazy"
                      className="aspect-[4/3] w-full bg-muted object-cover"
                    />
                  )}
                  <h3 className="break-words px-4 pt-4 text-lg font-semibold">{bin.title}</h3>
                </BinProfileLink>
                <div className="space-y-3 px-4 pb-4">
                  <p className="text-sm text-muted-foreground">
                    {bin.city}, {bin.country} · {categoryLabel(bin.category)}
                    {readPin(bin) && " · Pinned"}
                  </p>
                  <StatusPill status={bin.moderation_status} />
                  {mapped.data &&
                    canEditLocation(bin.moderation_status) &&
                    !mapped.data.includes(bin.id) && (
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPinOff size={15} /> No map pin yet
                      </p>
                    )}
                  {savedId === bin.id && (
                    <ConfirmationStatus
                      className="text-sm font-medium"
                      message="Location saved."
                      confirmed
                    />
                  )}
                  {selected === bin.id ? (
                    <div className="space-y-2">
                      <p className="text-sm">Delete this bin permanently?</p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          disabled={remove.isPending}
                          ref={cancelDelete}
                          onClick={() => {
                            restoreDelete.current = bin.id;
                            setSelected(null);
                          }}
                        >
                          Cancel
                        </Button>
                        <HoldToConfirm
                          variant="destructive"
                          disabled={remove.isPending}
                          label="Hold to delete bin"
                          busyLabel="Deleting…"
                          confirmation="Delete this bin permanently?"
                          onConfirm={() => remove.mutate(bin)}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {bin.owner_id === userId && canEditLocation(bin.moderation_status) && (
                        <Button
                          variant="outline"
                          disabled={remove.isPending}
                          aria-label={`Edit location for ${bin.title}`}
                          onClick={() => {
                            remove.reset();
                            setSelected(null);
                            setSavedId(null);
                            setEditing(bin);
                          }}
                        >
                          <MapPin /> Edit location
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        disabled={remove.isPending}
                        data-delete-trigger
                        aria-label={`Delete ${bin.title}`}
                        onClick={() => {
                          remove.reset();
                          setSelected(bin.id);
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {editing && canEditLocation(editing.moderation_status) && (
        <Suspense fallback={<Loading label="Opening location editor…" />}>
          <LocationEditor
            title={editing.title}
            initial={{ ...editing, pin: readPin(editing) }}
            mode={editing.moderation_status}
            onClose={() => setEditing(null)}
            onSave={async (location) => {
              await updateBinLocation({
                data: { ...location, id: editing.id, updatedAt: editing.updated_at },
              });
              setSavedId(editing.id);
              // Approval and public visibility can change, including the photo URL.
              void qc.invalidateQueries();
              void router.invalidate();
            }}
          />
        </Suspense>
      )}
    </section>
  );
}
