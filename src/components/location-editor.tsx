import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, MapPinned, MapPinOff } from "lucide-react";
import { BinGlobe } from "./bin-globe";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { useMapFocus } from "@/hooks/use-map-focus";
import { friendlyError } from "@/lib/bins";
import { locationFields, sameLocation, type BinLocation } from "@/lib/bin-location";
import { precisePinsEnabled } from "@/lib/map-pins";
import { camera } from "@/lib/globe";
import { countryView, indexTowns, nearestTown } from "@/lib/location-picker";
import {
  countryIndex,
  editorTowns,
  placeKey,
  resolveCountries,
  type Place,
  type Point,
  type Town,
} from "@/lib/map-places";
import "./bin-globe.css";
import "./location-editor.css";

const LocalMap = lazy(() => import("./local-map"));

type Props = {
  title: string;
  initial: BinLocation;
  photoPin?: boolean;
  mode: "approved" | "pending" | "upload";
  onSave: (location: BinLocation) => Promise<void> | void;
  onClose: () => void;
};

export default function LocationEditor({ title, initial, photoPin, mode, onSave, onClose }: Props) {
  const mapFocus = useMapFocus();
  const [country, setCountry] = useState<string | null>(null);
  const [city, setCity] = useState(initial.city);
  const [pin, setPin] = useState<Point | null>(initial.pin ?? null);
  const [local, setLocal] = useState(!!initial.pin);
  const [suggest, setSuggest] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const [textOnly, setTextOnly] = useState(false);
  const [problem, setProblem] = useState("");
  const [saving, setSaving] = useState(false);
  const names = useQuery({
    queryKey: ["map-countries"],
    queryFn: countryIndex,
    staleTime: Infinity,
    retry: 1,
  });
  const countries = useMemo(
    () => Object.entries(names.data ?? {}).sort(([, a], [, b]) => a.localeCompare(b, "en-GB")),
    [names.data],
  );
  const original = useMemo(
    () => names.data && resolveCountries([initial], names.data)[0],
    [initial, names.data],
  );
  const code = country ?? original?.code ?? "";
  const label = names.data?.[code] ?? "";
  const towns = useQuery({
    queryKey: ["map-towns", code],
    queryFn: () => editorTowns(code),
    enabled: !!code,
    staleTime: Infinity,
    retry: 1,
  });
  const index = useMemo(() => indexTowns(code, towns.data ?? []), [code, towns.data]);
  const match = index.match(city);
  const options = useMemo(() => index.search(city), [city, index]);
  const preview = useMemo<Place[]>(
    () =>
      match
        ? [
            {
              name: match[0],
              country: label,
              key: placeKey(code, match[0]),
              coordinates: [match[1], match[2]],
              bins: [],
            },
          ]
        : [],
    [match, code, label],
  );
  const region = useMemo(
    () => (match ? camera(match[1], match[2], 115) : countryView(index.entries)),
    [index, match],
  );
  const value = { city: city.trim(), country: label, ...(precisePinsEnabled ? { pin } : {}) };
  const unchanged = sameLocation(
    { ...initial, country: code === original?.code ? label : initial.country },
    value,
  );
  // A photograph can supply a pin even on a border or outside the town index.
  // Keep it reviewable without pretending to have resolved its place name.
  const street =
    precisePinsEnabled &&
    local &&
    (preview[0] ??
      (pin && {
        key: "photo",
        name: city || "photo location",
        country: label,
        coordinates: pin,
        bins: [],
      }));
  const unnamedPhoto = mode === "upload" && photoPin && !initial.city && !!pin;
  const valid =
    (unnamedPhoto ||
      (!!towns.data &&
        locationFields.safeParse(value).success &&
        (!!match || textOnly || !!pin))) &&
    (!street || !!pin) &&
    (mode === "upload" || !unchanged);
  const showChoices = suggest && !!options.length && (!match || options.length > 1);
  const allowText = mode === "approved" || mode === "pending";

  function change(next: string, typing = false) {
    setProblem("");
    setTextOnly(false);
    setPin(null);
    setLocal(false);
    setCity(next);
    setSuggest(typing);
  }
  function choose(town: Town) {
    change(town[0]);
    if (window.matchMedia("(pointer: coarse)").matches) searchInput.current?.blur();
  }
  async function save() {
    if (!valid || saving) return;
    setProblem("");
    setSaving(true);
    try {
      await onSave(value);
      onClose();
    } catch (error) {
      setProblem(friendlyError(error));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent
        className="location-editor"
        {...mapFocus}
        onOpenAutoFocus={(e) => e.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (showChoices) {
            event.preventDefault();
            searchInput.current?.focus();
            setSuggest(false);
          }
        }}
      >
        <div className="min-w-0 pr-6">
          <DialogTitle className="text-2xl">
            {mode === "upload" ? "Choose a location" : "Edit location"}
          </DialogTitle>
          <DialogDescription className="mt-1 truncate">{title || "Your new bin"}</DialogDescription>
        </div>
        <p className="text-sm">
          {photoPin && pin === initial.pin && pin
            ? "This pin is within 100 m of the photo’s GPS location. Drag to adjust it. Only pin public places."
            : street
              ? "Tap the map or drag the pin. Only pin public places. Everyone can see the spot after approval."
              : "Search for a town or drag the marker to a nearby town. Leave out private addresses."}
        </p>
        <div className="location-fields">
          <label className="field min-w-0" htmlFor="bin-country">
            Country
            <select
              id="bin-country"
              aria-label="Country"
              disabled={!names.data || saving}
              value={code}
              onChange={(e) => {
                setCountry(e.target.value);
                change(code ? "" : city, true);
              }}
            >
              <option value="" disabled>
                Choose country
              </option>
              {countries.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="relative min-w-0"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) setSuggest(false);
            }}
          >
            <label className="field">
              Town or city
              <input
                ref={searchInput}
                disabled={!code || saving}
                autoComplete="off"
                placeholder="Search by name"
                maxLength={80}
                value={city}
                onChange={(e) => change(e.target.value, true)}
                onFocus={() => setSuggest(true)}
                onClick={() => setSuggest(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && showChoices && options[0]) {
                    e.preventDefault();
                    choose(options[0]);
                  }
                  if (e.key === "ArrowDown" && showChoices) {
                    e.preventDefault();
                    e.currentTarget.closest(".relative")?.querySelector("button")?.focus();
                  }
                }}
              />
            </label>
            {showChoices && (
              <div
                className="town-options"
                aria-label="Matching places"
                role="group"
                onKeyDown={(e) => {
                  const target = e.target as HTMLButtonElement;
                  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                  e.preventDefault();
                  const next =
                    e.key === "ArrowDown"
                      ? target.nextElementSibling
                      : target.previousElementSibling;
                  if (next instanceof HTMLButtonElement) next.focus();
                  else if (e.key === "ArrowUp") searchInput.current?.focus();
                }}
              >
                {options.map((town) => (
                  <button
                    type="button"
                    key={town[0]}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(town)}
                  >
                    <MapPin size={15} />
                    {town[0]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        {!street && (names.isError || towns.isError) ? (
          <p role="alert" className="text-sm">
            We couldn’t load place names.{" "}
            <button
              className="underline"
              type="button"
              onClick={() => void (names.isError ? names : towns).refetch()}
            >
              Try again
            </button>
          </p>
        ) : !street && (!code || !towns.data) ? (
          <p className="location-placeholder" role="status">
            {names.isPending || code ? "Loading places…" : "Choose a country to see the map."}
          </p>
        ) : (
          <>
            {street ? (
              <Suspense fallback={<p className="location-placeholder">Opening local map…</p>}>
                <LocalMap
                  place={street}
                  pin={pin}
                  onPick={(point) => {
                    if (saving) return;
                    if (match && !nearestTown([match], point)) {
                      setProblem("That’s a long way from this town. Choose a closer town first.");
                      return;
                    }
                    setProblem("");
                    setPin(point);
                  }}
                />
              </Suspense>
            ) : (
              <BinGlobe
                towns={index.entries}
                places={preview}
                selected={preview}
                region={region}
                onSelect={() => {}}
                onPick={(point) => {
                  if (saving) return;
                  const nearby = point && nearestTown(index.entries, point);
                  if (nearby) choose(nearby);
                  else
                    setProblem(
                      "No nearby place in " + label + ". Try zooming in or searching by name.",
                    );
                }}
              />
            )}
            <div aria-live="polite" className="text-sm">
              {match || street ? (
                <div className="location-detail">
                  <div>
                    <p className="flex items-center gap-1.5 font-semibold">
                      <MapPin size={16} className="shrink-0" />
                      {match ? [match[0], label].join(", ") : city || "Photo location"}
                    </p>
                    {precisePinsEnabled && (
                      <p>
                        {street
                          ? pin
                            ? "Public pin selected"
                            : "Choose a spot on the map"
                          : "Town only"}
                      </p>
                    )}
                  </div>
                  {precisePinsEnabled && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setProblem("");
                        setPin(null);
                        setLocal(!local);
                      }}
                    >
                      {street ? (
                        <>
                          <MapPinOff size={16} />
                          Use town only
                        </>
                      ) : (
                        <>
                          <MapPinned size={16} />
                          Add a precise pin
                        </>
                      )}
                    </button>
                  )}
                </div>
              ) : city.trim() ? (
                <>
                  <p>
                    {options.length
                      ? "Select the town field to see matching places."
                      : "No pin found. Try a nearby town or tap the map."}
                  </p>
                  {allowText && (
                    <label className="mt-2 flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={textOnly}
                        onChange={(e) => setTextOnly(e.target.checked)}
                      />{" "}
                      Save the name only, without a map pin
                    </label>
                  )}
                </>
              ) : (
                <p>Tap the map or enter a town to place your pin.</p>
              )}
            </div>
          </>
        )}
        {mode !== "upload" && (
          <p className="location-notice">
            {mode === "approved"
              ? "Saving sends this bin back for approval. It’ll be hidden from public view until approved again. Its votes stay with it."
              : "This bin will stay in the approval queue."}
          </p>
        )}
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" disabled={saving || !valid} onClick={save}>
            {saving ? "Saving…" : mode === "upload" ? "Use location" : "Save location"}
          </Button>
        </div>
        <small className="text-center text-muted-foreground">
          Map data from Natural Earth and{" "}
          <a
            className="underline"
            href="https://www.geonames.org/"
            target="_blank"
            rel="noreferrer"
          >
            GeoNames
          </a>{" "}
          ·{" "}
          <a
            className="underline"
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
          >
            CC BY 4.0
          </a>
        </small>
      </DialogContent>
    </Dialog>
  );
}
