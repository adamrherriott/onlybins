import { BinProfileLink } from "@/components/bin-profile-link";
import { AdminLocationButton } from "./admin-location-button";
import { ImageIcon } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import { signedUrls } from "@/lib/media";
import { supabase } from "@/integrations/supabase/client";
import {
  categories,
  categoryLabel,
  statusLabel,
  type ModerationStatus,
} from "@/lib/bins";

const presets = {
  all: "All time",
  seven: "Last 7 days",
  thirty: "Last 30 days",
  custom: "Custom dates",
};
const sorts = {
  newest: "Newest bins",
  loves: "Most Loves",
  passes: "Most Passes",
  votes: "Most votes",
};
const pageSize = 24;
const fieldClass =
  "block w-full rounded-md border bg-background px-2 py-2 text-sm";
const gbDate = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "Europe/London",
});
const dateParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const count = new Intl.NumberFormat("en-GB");

type Filters = {
  search: string;
  category: string;
  status: string;
  period: keyof typeof presets;
  from: string;
  through: string;
  sort: keyof typeof sorts;
};
type Bin = {
  id: string;
  title: string;
  city: string;
  country: string;
  category: string;
  moderation_status: ModerationStatus;
  created_at: string;
  loves: number;
  passes: number;
};
type Results = { total: number; bins: Bin[] };

const initial: Filters = {
  search: "",
  category: "",
  status: "",
  period: "all",
  from: "",
  through: "",
  sort: "newest",
};

function voteDates(filters: Filters) {
  if (filters.period === "all") return { from: null, through: null };
  if (filters.period === "custom")
    return { from: filters.from, through: filters.through };
  const parts = Object.fromEntries(
    dateParts.formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  const through = parts["year"] + "-" + parts["month"] + "-" + parts["day"];
  const start = new Date(through);
  start.setUTCDate(start.getUTCDate() - (filters.period === "seven" ? 6 : 29));
  return { from: start.toISOString().slice(0, 10), through };
}

export function AdminBinCatalogue({ userId }: { userId: string }) {
  const [draft, setDraft] = useState(initial);
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(0);
  const [validation, setValidation] = useState("");
  const dates = voteDates(filters);
  const query = useQuery({
    queryKey: ["admin-bin-catalogue", userId, filters, dates, page],
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .rpc("onlybins_admin_bins", {
          _search: filters.search.trim(),
          _category: filters.category || null,
          _status: filters.status || null,
          _from: dates.from,
          _through: dates.through,
          _sort: filters.sort,
          _page: page,
        })
        .abortSignal(signal);
      if (error) throw error;
      return data as unknown as Results;
    },
  });

  const privateBinIds = (query.data?.bins ?? [])
    .filter((bin) => bin.moderation_status !== "approved")
    .map((bin) => bin.id)
    .sort();
  const photos = useQuery({
    queryKey: ["admin-bin-photos", userId, privateBinIds],
    enabled: privateBinIds.length > 0,
    retry: false,
    gcTime: 0,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      // Existing bin and storage policies govern access to unpublished photos.
      const { data, error } = await supabase
        .from("bins")
        .select("id, image_path")
        .in("id", privateBinIds)
        .abortSignal(signal);
      if (error) throw error;
      const urls = await signedUrls(
        "bin-images",
        data.map((row) => row.image_path),
      );
      return Object.fromEntries(
        data.map((row) => [row.id, urls[row.image_path]]),
      );
    },
  });

  function setField<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      draft.period === "custom" &&
      (!draft.from || !draft.through || draft.from > draft.through)
    ) {
      setValidation(
        "Choose a start and end date, with the end date on or after the start date.",
      );
      return;
    }
    setValidation("");
    setFilters(draft);
    setPage(0);
  }

  if (query.isError && (query.error as { code?: string }).code === "42501") {
    return (
      <ErrorState message="This area is for OnlyBins administrators only." />
    );
  }

  return (
    <section aria-label="Bin catalogue" className="space-y-4">
      <form
        onSubmit={apply}
        className="space-y-3 rounded-2xl border bg-card p-4"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1 text-sm">
            Search bins
            <input
              className={fieldClass}
              type="search"
              maxLength={100}
              value={draft.search}
              placeholder="Name, location or uploader"
              onChange={(event) => setField("search", event.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm">
            Category
            <select
              className={fieldClass}
              aria-label="Category"
              value={draft.category}
              onChange={(event) => setField("category", event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            Status
            <select
              className={fieldClass}
              aria-label="Status"
              value={draft.status}
              onChange={(event) => setField("status", event.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            Vote period
            <select
              className={fieldClass}
              aria-label="Vote period"
              value={draft.period}
              onChange={(event) =>
                setField("period", event.target.value as Filters["period"])
              }
            >
              {Object.entries(presets).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm">
            Sort by
            <select
              className={fieldClass}
              aria-label="Sort by"
              value={draft.sort}
              onChange={(event) =>
                setField("sort", event.target.value as Filters["sort"])
              }
            >
              {Object.entries(sorts).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {draft.period === "custom" && (
            <>
              <label className="space-y-1 text-sm">
                From
                <input
                  className={fieldClass}
                  type="date"
                  required
                  value={draft.from}
                  onChange={(event) => setField("from", event.target.value)}
                />
              </label>
              <label className="space-y-1 text-sm">
                Through
                <input
                  className={fieldClass}
                  type="date"
                  required
                  value={draft.through}
                  onChange={(event) => setField("through", event.target.value)}
                />
              </label>
            </>
          )}
        </div>
        {validation && (
          <p role="alert" className="text-sm text-destructive">
            {validation}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Apply filters</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(initial);
              setFilters(initial);
              setPage(0);
              setValidation("");
            }}
          >
            Clear filters
          </Button>
        </div>
      </form>
      {query.isPending && <Loading label="Finding bins…" />}
      {query.isError && (
        <ErrorState
          message="Could not load the bin catalogue."
          onRetry={() => void query.refetch()}
        />
      )}
      {query.isSuccess && (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            {count.format(query.data.total)} matching{" "}
            {query.data.total === 1 ? "bin" : "bins"}
            {" · "}
            {dates.from && dates.through
              ? "Votes from " +
                dates.from +
                " through " +
                dates.through +
                " (UK time)"
              : "All recorded votes"}
          </p>
          {query.data.total === 0 && <p>No bins match these filters.</p>}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {query.data.bins.map((bin) => (
              <li
                key={bin.id}
                className="min-w-0 rounded-2xl border bg-card p-3"
              >
                <BinProfileLink source="admin-catalogue"
                  to="/bin/$id"
                  params={{ id: bin.id }}
                  className="flex items-center gap-3"
                >
                  <BinThumbnail
                    src={
                      bin.moderation_status === "approved"
                        ? "/api/public/bin-photo/" +
                          encodeURIComponent(bin.id) +
                          "?size=thumbnail"
                        : photos.data?.[bin.id]
                    }
                  />
                  <div className="min-w-0 break-words">
                    <h2 className="font-semibold underline">{bin.title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {bin.city}, {bin.country}
                    </p>
                  </div>
                </BinProfileLink>
                <p className="mt-2 text-xs text-muted-foreground">
                  {categoryLabel(bin.category)} ·{" "}
                  {statusLabel[bin.moderation_status]} ·{" "}
                  {gbDate.format(new Date(bin.created_at))}
                </p>
                <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 tabular-nums">
                  <div className="flex gap-1">
                    <dt>Loves</dt>
                    <dd className="font-semibold text-primary">
                      {count.format(bin.loves)}
                    </dd>
                  </div>
                  <div className="flex gap-1">
                    <dt>Passes</dt>
                    <dd className="font-semibold">
                      {count.format(bin.passes)}
                    </dd>
                  </div>
                </dl>
                <div className="mt-3">
                  <AdminLocationButton bin={bin} />
                </div>
              </li>
            ))}
          </ul>
          {(page > 0 || query.data.total > pageSize) && (
            <nav
              className="flex items-center justify-between gap-2"
              aria-label="Bin results pages"
            >
              <Button
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <span className="text-sm">Page {page + 1}</span>
              <Button
                variant="outline"
                disabled={(page + 1) * pageSize >= query.data.total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function BinThumbnail({ src }: { src: string | undefined }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return (
    <span
      aria-hidden="true"
      className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-md bg-muted text-muted-foreground"
    >
      <ImageIcon className="h-5 w-5" />
      {src && src !== failedSrc && (
        <img
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          width="64"
          height="64"
          alt=""
          src={src}
          onError={() => setFailedSrc(src)}
        />
      )}
    </span>
  );
}
