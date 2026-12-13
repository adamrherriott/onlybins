import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LocateFixed, MapPin, MapPinOff, Search } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "./ui/dialog";
import { useMapFocus } from "@/hooks/use-map-focus";
import { getMapArea } from "@/lib/map-area.functions";
import { approximatePoint, townForPoint } from "@/lib/map-lookup";
import { countryIndex, editorTowns, resolveCountries, type Point } from "@/lib/map-places";
import { indexTowns } from "@/lib/location-picker";
import { publicPin } from "@/lib/map-pins";
import type { BinLocation } from "@/lib/bin-location";
import type { Camera } from "@/lib/globe";
import "./bin-globe.css";
import "./location-editor.css";

const LocalMap = lazy(() => import("./local-map"));
const LocationEditor = lazy(() => import("./location-editor"));

type Props = {
  title: string;
  initial: BinLocation;
  photoPin: boolean;
  onSave: (value: BinLocation) => void;
  onClose: () => void;
};

async function startingView(initial: BinLocation): Promise<Camera | null> {
  if (initial.city && initial.country) {
    const code = resolveCountries([initial], await countryIndex())[0]?.code;
    if (code) {
      const town = indexTowns(code, await editorTowns(code)).match(initial.city);
      if (town) return { centre: [town[1], town[2]], zoom: 13 };
    }
  }
  const area = await getMapArea();
  return area ? { centre: area, zoom: 11 } : null;
}

export default function UploadMap({ title, initial, photoPin, onSave, onClose }: Props) {
  const mapFocus = useMapFocus();
  const cache = useQueryClient();
  const [view, setView] = useState<Camera>(() =>
    initial.pin ? { centre: initial.pin, zoom: 16 } : { centre: [10, 33], zoom: 2 },
  );
  const [selection, setSelection] = useState<BinLocation>(initial);
  const [finding, setFinding] = useState(false);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState("");
  const [byTown, setByTown] = useState(false);
  const movement = useRef(0);
  const lookup = useRef(0);
  const { city, country, pin } = selection;
  const named = !!city.trim() && !!country.trim();
  const isPhoto = photoPin && !!pin && pin === initial.pin;

  useEffect(() => {
    let active = true;
    if (!initial.pin) {
      void startingView(initial)
        .then((start) => {
          if (active && start && movement.current === 0) setView(start);
        })
        .catch(() => {
          /* the map can still be moved by hand */
        });
    }
    return () => {
      active = false;
    };
  }, [initial]);

  // A late network hint or device response must never move the map out
  // from underneath someone who has already started exploring it.
  function moved() {
    movement.current++;
    setLocating(false);
    setNotice("");
  }
  function locate() {
    moved();
    const request = movement.current;
    function unavailable() {
      if (request !== movement.current) return;
      setLocating(false);
      setNotice("Location unavailable. Move the map or find a town instead.");
    }
    if (!navigator.geolocation) return unavailable();
    setLocating(true);
    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          if (request !== movement.current) return;
          const result = publicPin.safeParse([coords.longitude, coords.latitude]);
          if (!result.success) return unavailable();
          setLocating(false);
          setView({
            centre: approximatePoint(result.data),
            zoom: coords.accuracy > 2000 ? 11 : 16,
          });
          setNotice(
            pin ? "Map centred near you. Tap to move the pin here." : "Map centred near you.",
          );
        },
        unavailable,
        { timeout: 10000, maximumAge: 60000, enableHighAccuracy: true },
      );
    } catch {
      unavailable();
    }
  }

  async function pick(point: Point) {
    moved();
    const request = ++lookup.current;
    setFinding(true);
    setSelection({ city: "", country: "", pin: point });
    const town = await townForPoint(point, cache).catch(() => null);
    if (lookup.current !== request) return;
    setSelection({ city: town?.city ?? "", country: town?.country ?? "", pin: point });
    setFinding(false);
  }

  if (byTown)
    return (
      <Suspense fallback={<p role="status">Opening town search…</p>}>
        <LocationEditor
          mode="upload"
          title={title}
          initial={{ city, country }}
          onClose={() => setByTown(false)}
          onSave={onSave}
        />
      </Suspense>
    );

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="location-editor upload-map"
        {...mapFocus}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="min-w-0 pr-6">
          <DialogTitle className="text-2xl">
            {isPhoto ? "Review photo pin" : "Choose a location"}
          </DialogTitle>
          <DialogDescription className="mt-1">
            {isPhoto
              ? "Your pin is within 100 m of the photo’s GPS location. Drag it to adjust."
              : "Drag and zoom to find the bin. Tap to place a pin, then drag it to adjust."}
          </DialogDescription>
        </div>
        <div className="upload-map-tools">
          <Button type="button" variant="outline" onClick={locate} disabled={locating}>
            <LocateFixed />
            {locating ? "Locating…" : "Use my location"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              moved();
              setByTown(true);
            }}
          >
            <Search /> Choose by town
          </Button>
        </div>
        <div onPointerDownCapture={moved} onKeyDownCapture={moved} onWheelCapture={moved}>
          <Suspense
            fallback={
              <p className="location-placeholder" role="status">
                Opening map…
              </p>
            }
          >
            <LocalMap place={undefined} pin={pin ?? null} initialView={view} onPick={pick} />
          </Suspense>
        </div>
        <div className="location-detail">
          <div role="status" className="text-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              <MapPin size={16} className="shrink-0" />
              {finding
                ? "Finding the town…"
                : named
                  ? city + ", " + country
                  : pin
                    ? "Pin placed"
                    : "Tap the map to place a pin"}
            </p>
            <p>
              {notice ||
                (pin && !finding && !named
                  ? "Add the town and country on the upload form."
                  : pin
                    ? "This spot will be public after approval."
                    : named
                      ? "Town only"
                      : "Your location only centres the map.")}
            </p>
          </div>
          {pin && named && !finding && (
            <button
              type="button"
              onClick={() => {
                moved();
                setSelection({ city, country, pin: null });
              }}
            >
              <MapPinOff size={16} />
              Use town only
            </button>
          )}
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            disabled={finding || (!pin && !named)}
            onClick={() => {
              onSave(selection);
              onClose();
            }}
          >
            Use location
          </Button>
        </div>
        <small className="text-muted-foreground text-center">
          Place names from{" "}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>{" "}
          ·{" "}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </small>
      </DialogContent>
    </Dialog>
  );
}
