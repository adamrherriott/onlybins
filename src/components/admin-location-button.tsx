import { ConfirmationPulse } from "@/components/confirmation-feedback";
import { lazy, Suspense, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { pinTable, precisePinsEnabled, readPin, type PinColumns } from "@/lib/map-pins";
import { canEditLocation } from "@/lib/bin-location";
import { updateAdminBinLocation } from "@/lib/bin-location.functions";
import type { BinRow } from "@/lib/bins-api";
import { Button } from "./ui/button";

const LocationEditor = lazy(() => import("./location-editor"));
type Summary = Pick<BinRow, "id" | "title" | "moderation_status">;
type Snapshot = Summary & PinColumns & Pick<BinRow, "updated_at" | "city" | "country">;

export function AdminLocationButton({
  bin,
  disabled = false,
}: {
  bin: Summary;
  disabled?: boolean;
}) {
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const router = useRouter();
  const [editing, setEditing] = useState<Snapshot | null>(null);
  const [opening, setOpening] = useState(false);
  if (!isAdmin || !canEditLocation(bin.moderation_status)) return null;

  async function open() {
    if (opening) return;
    setOpening(true);
    try {
      // The catalogue RPC has no version stamp. Read a fresh snapshot through
      // the caller's RLS permissions before either admin screen starts editing.
      const table = pinTable(supabase);
      const { data, error } = await (
        precisePinsEnabled
          ? table.select(
              "id, title, city, country, moderation_status, updated_at, pin_longitude, pin_latitude",
            )
          : table.select("id, title, city, country, moderation_status, updated_at")
      )
        .eq("id", bin.id)
        .maybeSingle();
      if (error || !data || !canEditLocation(data.moderation_status)) {
        toast.error("This bin is unavailable for editing. Refresh the list and try again.");
        return;
      }
      setEditing(data);
    } catch {
      toast.error("Couldn’t load this location. Please try again.");
    } finally {
      setOpening(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || opening}
        aria-label={"Edit location for " + bin.title}
        onClick={open}
      >
        <MapPin />
        {opening ? "Opening…" : "Edit location"}
      </Button>
      {editing && canEditLocation(editing.moderation_status) && (
        <Suspense fallback={<span role="status">Opening map…</span>}>
          <LocationEditor
            title={editing.title}
            initial={{ ...editing, pin: readPin(editing) }}
            mode={editing.moderation_status}
            onClose={() => setEditing(null)}
            onSave={async (location) => {
              await updateAdminBinLocation({
                data: { ...location, id: editing.id, updatedAt: editing.updated_at },
              });
              toast.success("Location saved. The bin is awaiting approval.", {
                icon: <ConfirmationPulse />,
              });
              void qc.invalidateQueries();
              void router.invalidate();
            }}
          />
        </Suspense>
      )}
    </>
  );
}
