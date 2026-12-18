import { AccountAgreementGate } from "@/components/account-agreement";
import { createFileRoute, Link } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  ImagePlus,
  MapPin,
  MapPinned,
  MapPinOff,
  Heart,
  UploadCloud,
  Sparkles,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { BinPhotoCrop, type PhotoCrop } from "@/components/bin-photo-crop";
import { PageHeading } from "@/components/onlybins";
import type { BinLocation } from "@/lib/bin-location";
import type { PhotoLocation } from "@/lib/photo-location";
import { precisePinsEnabled } from "@/lib/map-pins";
import { uploadBin } from "@/lib/bin-media.functions";
import { useAuth } from "@/hooks/use-auth";
import { categories, friendlyError, pageHead, validateBin, validatePhoto } from "@/lib/bins";
import { reencodeImage } from "@/lib/media";
import { triggerHaptic } from "@/lib/haptics";

const LocationEditor = lazy(() => import("@/components/location-editor"));
const UploadMap = lazy(() => import("@/components/upload-map"));
const uploadStages = {
  preparing: {
    label: "Preparing your photo",
    messages: [
      "Getting your bin date-ready…",
      "Making sure we get its good side…",
      "Every bin deserves a glow-up…",
    ],
    icon: Heart,
  },
  compressing: {
    label: "Optimising your photo",
    messages: [
      "A little makeover never hurt…",
      "Getting your bin looking wheelie good…",
      "A little less baggage…",
    ],
    icon: Sparkles,
  },
  submitting: {
    label: "Uploading your photo and submitting for approval",
    messages: [
      "Sending unsolicited bin pics…",
      "Playing matchmaker…",
      "Delivering a wheelie good bin pic…",
    ],
    icon: UploadCloud,
  },
  complete: {
    label: "Submitted for moderation",
    messages: [
      "Your bin is ready to mingle!",
      "Another eligible bin on the market!",
      "Love at first waste?",
    ],
    icon: CheckCircle2,
  },
} as const;
type UploadStage = keyof typeof uploadStages;
type UploadStatus = { stage: UploadStage; message: string };
const steps = ["preparing", "compressing", "submitting"] as const;

function uploadStatus(stage: UploadStage): UploadStatus {
  const { messages } = uploadStages[stage];
  return { stage, message: messages[Math.floor(Math.random() * messages.length)] ?? messages[0] };
}

function UploadProgress({ status }: { status: UploadStatus }) {
  const { stage, message } = status;
  const { label, icon: Icon } = uploadStages[stage];
  const completed = stage === "complete" ? steps.length : steps.indexOf(stage);
  return (
    <div className="w-full px-2 py-3 text-center">
      <div role="status" aria-live="polite" aria-atomic="true">
        <div className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
          <Icon
            aria-hidden="true"
            size={32}
            className={
              stage === "complete"
                ? "motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:duration-300"
                : "motion-safe:animate-pulse"
            }
          />
        </div>
        <p className="text-lg font-semibold text-foreground">{message}</p>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>
      <div className="mt-4 flex gap-1.5" aria-hidden="true">
        {steps.map((step, index) => (
          <div key={step} className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-primary/10">
            <div
              className={`h-full rounded-full motion-safe:transition-colors motion-safe:duration-300 ${index < completed ? "bg-primary" : index === completed ? "bg-primary/60 motion-safe:animate-pulse" : ""}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

type LocationChoice = BinLocation & { fromPhoto?: boolean; needsPlace?: boolean };

export const Route = createFileRoute("/_authenticated/upload")({
  head: () =>
    pageHead("Upload a bin", "Give a great bin its moment on OnlyBins.", { noindex: true }),
  component: () => (
    <AccountAgreementGate>
      <Upload />
    </AccountAgreementGate>
  ),
});
function Upload() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [crop, setCrop] = useState<PhotoCrop | null>(null);
  const [photo, setPhoto] = useState<PhotoLocation | null>();
  const [readError, setReadError] = useState(false);
  const [manual, setManual] = useState<LocationChoice | null>(null);
  const [choosing, setChoosing] = useState<LocationChoice | null>(null);
  const [editing, setEditing] = useState(false);
  const [photoSize, setPhotoSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    let current = true;
    void import("@/lib/photo-location")
      .then(({ suggestLocation }) => suggestLocation(file))
      .catch(() => {
        if (current) setReadError(true);
        return null;
      })
      .then((location) => {
        if (current) setPhoto(location);
      });
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  // A suggestion is only a default. Typing or using the map always wins,
  // including if the lookup completes while someone is editing the fields.
  const city = manual?.city ?? photo?.city ?? "";
  const country = manual?.country ?? photo?.country ?? "";
  const fromPhoto = precisePinsEnabled && !!photo && (!manual || !!manual.fromPhoto);
  const pin = manual ? (manual.pin ?? null) : fromPhoto ? photo.point : null;
  const suggested = !!pin && pin === photo?.point;
  const needsPlace = !!manual?.needsPlace || (fromPhoto && !photo.city);
  const missingTown = !!pin && needsPlace && (!city.trim() || !country.trim());
  function saveSelection(next: BinLocation) {
    setManual({
      ...next,
      fromPhoto:
        !!choosing?.fromPhoto &&
        (next.pin === photo?.point ||
          (!next.pin && next.city === choosing.city && next.country === choosing.country)),
      needsPlace: !!next.pin && (!next.city || !next.country),
    });
    setChoosing(null);
  }
  const [fields, setFields] = useState({
    title: "",
    category: "recycling",
    caption: "",
  });
  // Only the selected public pin is submitted, separately from the text fields.
  const f = { ...fields, city, country };
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<UploadStatus | null>(null);
  const [uploadError, setUploadError] = useState("");
  const submitting = useRef(false);
  const screen =
    status?.stage === "complete" ? "success" : status ? "progress" : uploadError ? "error" : "form";
  const screenRef = useRef<HTMLDivElement>(null);
  const previousScreen = useRef(screen);
  useEffect(() => {
    if (previousScreen.current === screen) return;
    previousScreen.current = screen;
    screenRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [screen]);

  function resetUpload() {
    setFile(null);
    setPreview("");
    setCrop(null);
    setPhoto(undefined);
    setReadError(false);
    setManual(null);
    setChoosing(null);
    setEditing(false);
    setPhotoSize({ width: 0, height: 0 });
    setFields({ title: "", category: "recycling", caption: "" });
    setErr("");
    setUploadError("");
    setStatus(null);
  }

  async function submit() {
    if (submitting.current || editing || choosing || status?.stage === "complete") return;
    setErr("");
    setUploadError("");
    if (!file) {
      setErr("Choose a photograph first.");
      return;
    }
    const issue = validateBin(f);
    if (issue || !user) {
      setErr(issue ?? "Please sign in again.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setStatus(uploadStatus("preparing"));
    try {
      const blob = await reencodeImage(file, undefined, crop?.area, () =>
        setStatus(uploadStatus("compressing")),
      );
      const data = new FormData();
      data.set("photo", blob, "bin.webp");
      for (const [key, value] of Object.entries(f)) data.set(key, value);
      if (pin) data.set("pin", JSON.stringify(pin));
      if (crop) data.set("cropped", "1");
      setStatus(uploadStatus("submitting"));
      await uploadBin({ data });
      triggerHaptic("upload");
      void qc.invalidateQueries({ queryKey: ["own-bins"] });
      setStatus(uploadStatus("complete"));
    } catch (x) {
      setStatus(null);
      setUploadError(friendlyError(x));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (screen !== "form")
    return (
      <div className="form-layout" ref={screenRef} tabIndex={-1}>
        <PageHeading
          title="Some bins deserve to be seen."
          subtitle="Give your favourite bin its moment."
        />
        <section className="flex min-h-[340px] flex-col items-center justify-center gap-5 rounded-2xl border border-primary/15 bg-card px-4 py-10 text-center sm:px-8">
          {status && (
            <div className="w-full max-w-md">
              <UploadProgress status={status} />
            </div>
          )}
          {screen === "progress" && (
            <p className="max-w-sm text-sm text-muted-foreground">
              Keep this page open while we upload your bin.
            </p>
          )}
          {screen === "error" && (
            <>
              <div role="alert" className="flex max-w-md flex-col items-center gap-3">
                <div className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary">
                  <AlertCircle size={32} aria-hidden="true" />
                </div>
                <h2 className="text-xl font-semibold">Well, that was rubbish.</h2>
                <p className="text-sm text-muted-foreground">{uploadError}</p>
                <p className="text-sm text-muted-foreground">
                  Your photo and details are still here. If your connection dropped, check My
                  OnlyBins before retrying in case your bin was saved.
                </p>
              </div>
              <div className="flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
                <Button type="button" onClick={() => void submit()} disabled={busy}>
                  <RotateCcw aria-hidden="true" /> Retry upload
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setUploadError("");
                    setErr("");
                  }}
                >
                  Back to upload fields
                </Button>
              </div>
            </>
          )}
          {screen === "success" && (
            <>
              <p className="max-w-sm text-sm text-muted-foreground">
                Your bin is awaiting approval and will appear in Discover once a moderator approves
                it.
              </p>
              <div className="flex w-full max-w-xs flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
                <Button type="button" onClick={resetUpload}>
                  <ImagePlus aria-hidden="true" /> Upload another bin
                </Button>
                <Button asChild variant="outline">
                  <Link to="/my-onlybins">See My OnlyBins</Link>
                </Button>
              </div>
            </>
          )}
        </section>
      </div>
    );
  const text = (k: "title" | "city" | "country", label: string, full = false) => (
    <label className={`field ${full ? "full" : ""}`}>
      {label}
      <input
        required
        disabled={busy}
        maxLength={80}
        value={f[k]}
        onChange={(e) => {
          if (k === "title") setFields({ ...fields, title: e.target.value });
          else
            setManual({
              city,
              country,
              [k]: e.target.value,
              // A valid pin can exist even if the town directory is offline.
              // A correction to a matched place always drops the previous pin.
              ...(needsPlace ? { pin, fromPhoto, needsPlace: true } : {}),
            });
        }}
      />
    </label>
  );
  return (
    <div className="form-layout" ref={screenRef} tabIndex={-1}>
      <PageHeading
        title="Some bins deserve to be seen."
        subtitle="Give your favourite bin its moment."
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="upload-zone">
          {preview ? (
            <div className="w-full min-w-0">
              {crop ? (
                <div
                  role="img"
                  aria-label="Cropped photograph preview"
                  className="relative mx-auto overflow-hidden rounded-[10px]"
                  style={{
                    aspectRatio: crop.area.width / crop.area.height,
                    width: `min(100%, ${(240 * crop.area.width) / crop.area.height}px)`,
                    minWidth: 1,
                  }}
                >
                  <img
                    src={preview}
                    alt=""
                    className="absolute"
                    style={{
                      width: `${(photoSize.width / crop.area.width) * 100}%`,
                      height: `${(photoSize.height / crop.area.height) * 100}%`,
                      left: `${(-crop.area.x / crop.area.width) * 100}%`,
                      top: `${(-crop.area.y / crop.area.height) * 100}%`,
                      maxWidth: "none",
                      borderRadius: 0,
                    }}
                  />
                </div>
              ) : (
                <img
                  src={preview}
                  alt="Selected photograph preview"
                  onLoad={(event) => {
                    const { naturalWidth: width, naturalHeight: height } = event.currentTarget;
                    setPhotoSize({ width, height });
                  }}
                />
              )}
              <Button
                variant="outline"
                type="button"
                disabled={busy || !photoSize.width}
                onClick={() => setEditing(true)}
              >
                Adjust photo
              </Button>
              <Button
                variant="ghost"
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                Change photograph
              </Button>
            </div>
          ) : (
            <div>
              <ImagePlus size={28} />
              <p className="sample-note my-3">JPEG, PNG or WebP · Up to 10 MB</p>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => input.current?.click()}
              >
                <Camera /> Choose photograph
              </Button>
              {precisePinsEnabled && (
                <p className="mt-3 max-w-sm text-sm text-muted-foreground">
                  If your photo has GPS data, we’ll add an approximate pin. You can move or remove
                  it before uploading.
                </p>
              )}
            </div>
          )}
          <input
            ref={input}
            type="file"
            disabled={busy}
            className="hidden"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Bin photograph"
            onChange={(e) => {
              const x = e.target.files?.[0];
              e.target.value = "";
              if (!x) return;
              const issue = validatePhoto(x);
              if (issue) {
                setErr(issue);
                return;
              }
              setErr("");
              setReadError(false);
              setPhoto(undefined);
              if (manual?.fromPhoto) setManual(null);
              setFile(x);
              setPreview("");
              setCrop(null);
              setPhotoSize({ width: 0, height: 0 });
            }}
          />
        </div>
        <div className="form-grid">
          {text("title", "Bin name", true)}
          <div className="field full">
            <p className="text-sm font-normal text-muted-foreground" role="status">
              {missingTown && "Enter the town and country below. "}
              {suggested
                ? "We’ve placed a pin within 100 m of your photo’s GPS location. It’ll be public once approved."
                : pin
                  ? "Your pin will be public once approved. Only pin public places."
                  : !manual && file && photo === undefined
                    ? "Checking your photo for a location…"
                    : !manual && file && !photo?.city
                      ? readError
                        ? "We couldn’t check this photo’s location. Try the original file or choose on the map."
                        : "We couldn't find a location in this photo. Some phones remove location data when sharing. Drop a pin on the map or enter the town and country below."
                      : !manual && photo
                        ? "Check the town and country suggested from your photo."
                        : "Only the town and country will be shown."}
            </p>
          </div>
          {text("city", "Town or city")}
          {text("country", "Country")}
          <div className="field full items-start">
            <div className="upload-location-actions flex flex-wrap gap-2">
              <Button
                type="button"
                variant={suggested ? "default" : "outline"}
                disabled={busy}
                onClick={() => setChoosing({ city, country, pin, fromPhoto })}
              >
                <MapPin /> {suggested ? "Review photo pin" : pin ? "Adjust pin" : "Choose on map"}
              </Button>
              {(fromPhoto || pin) && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    setManual({
                      city,
                      country,
                      pin: pin ? null : (photo?.point ?? null),
                      fromPhoto,
                    })
                  }
                >
                  {pin ? (
                    <>
                      <MapPinOff /> Use town only
                    </>
                  ) : (
                    <>
                      <MapPinned /> Use photo pin
                    </>
                  )}
                </Button>
              )}
              {precisePinsEnabled && photo && manual && !fromPhoto && !pin && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    setChoosing({
                      city: photo.city,
                      country: photo.country,
                      pin: photo.point,
                      fromPhoto: true,
                    })
                  }
                >
                  <MapPinned /> Review photo pin
                </Button>
              )}
            </div>
          </div>
          <label className="field full">
            Category
            <select
              disabled={busy}
              value={f.category}
              onChange={(e) => setFields({ ...fields, category: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="field full">
            Caption (optional · {f.caption.length}/300)
            <textarea
              disabled={busy}
              rows={3}
              maxLength={300}
              value={f.caption}
              onChange={(e) => setFields({ ...fields, caption: e.target.value })}
            />
          </label>
        </div>
        <p role="alert" className="text-destructive text-sm mt-4">
          {err}
        </p>
        <div className="form-actions">
          <Button type="submit" disabled={busy}>
            {busy ? "Uploading…" : "Submit for approval"}
          </Button>
        </div>
      </form>
      {choosing && (
        <Suspense fallback={<p role="status">Opening map…</p>}>
          {precisePinsEnabled ? (
            <UploadMap
              title={f.title}
              initial={choosing}
              photoPin={choosing.pin === photo?.point && !!choosing.pin}
              onClose={() => setChoosing(null)}
              onSave={saveSelection}
            />
          ) : (
            <LocationEditor
              title={f.title}
              initial={choosing}
              mode="upload"
              onClose={() => setChoosing(null)}
              onSave={saveSelection}
            />
          )}
        </Suspense>
      )}
      {editing && (
        <BinPhotoCrop
          src={preview}
          applied={crop}
          onClose={() => setEditing(false)}
          onApply={(next) => {
            setCrop(next);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
