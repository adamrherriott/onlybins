import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Loading geometry only: no fake scores, images, links or interactive controls. */
function LoadingShape({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div data-loading-skeleton="">
      <span className="sr-only" role="status">
        {label}
      </span>
      <div aria-hidden="true" className="ob-loading-shape">
        {children}
      </div>
    </div>
  );
}

function Shimmer({ className, ...props }: React.ComponentProps<typeof Skeleton>) {
  return <Skeleton {...props} className={cn("ob-skeleton", className)} />;
}

export function DiscoverSkeleton() {
  return (
    <LoadingShape label="Finding your next bin…">
      <div className="voting-feed">
        <div className="voting-stage">
          <div className="voting-stack">
            <div
              className="voting-stack-card"
              style={{ "--stack-depth": 2 } as React.CSSProperties}
            />
            <div
              className="voting-stack-card"
              style={{ "--stack-depth": 1 } as React.CSSProperties}
            />
            <div className="photo-card ob-discover-skeleton-card">
              <Shimmer className="absolute inset-0 rounded-none" />
              <div className="photo-top">
                <Shimmer className="h-7 w-24 rounded-full" />
              </div>
              <div className="photo-info space-y-3">
                <Shimmer className="h-8 w-3/4 rounded-lg" />
                <Shimmer className="h-4 w-1/2" />
                <Shimmer className="h-3 w-4/5" />
                <Shimmer className="h-3 w-2/5" />
              </div>
            </div>
          </div>
        </div>
        <div className="decision-bar">
          <Shimmer className="decision w-32" />
          <Shimmer className="decision w-32" />
        </div>
        <div className="vote-feedback" />
        <Shimmer className="mx-auto h-4 w-16" />
      </div>
    </LoadingShape>
  );
}

export function PublicDiscoverSkeleton() {
  return (
    <LoadingShape label="Finding bins…">
      <div className="mb-6 max-w-2xl space-y-3">
        <Shimmer className="h-8 w-3/4" />
        <Shimmer className="h-4 w-full" />
        <Shimmer className="h-4 w-11/12" />
        <Shimmer className="h-4 w-2/3" />
      </div>
      <Shimmer className="mb-6 h-10 w-44" />
      <div className="bin-grid">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Shimmer className="aspect-[4/3] w-full rounded-2xl" />
            <Shimmer className="h-5 w-4/5" />
            <Shimmer className="h-3 w-1/2" />
            <Shimmer className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </LoadingShape>
  );
}

export function DatingSkeleton({ publicView = false }: { publicView?: boolean }) {
  return (
    <LoadingShape label="Finding your dates…">
      <div className="dating-room">
        {!publicView && (
          <>
            <div className="date-progress">
              <Shimmer className="h-4 w-40 max-w-[55%]" />
              <Shimmer className="h-4 w-24 max-w-[35%]" />
              <Shimmer className="h-2.5 w-full rounded-full" />
            </div>
            <Shimmer className="date-line mb-3 h-5 w-3/4" />
            <div className="date-feedback" />
          </>
        )}
        <div className="date-pair">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="date-card"
              style={publicView ? { gridRow: "span 3" } : undefined}
            >
              <Shimmer className="ob-date-photo-skeleton w-full rounded-[.65rem]" />
              <Shimmer className="h-5 w-4/5" />
              <Shimmer className="h-4 w-3/5" />
              {!publicView && <Shimmer className="h-11 w-full rounded-xl max-md:h-12" />}
            </div>
          ))}
        </div>
      </div>
    </LoadingShape>
  );
}

export function BinProfileSkeleton({
  width,
  height,
}: {
  width?: number | undefined;
  height?: number | undefined;
}) {
  const aspectRatio = width && height ? `${width} / ${height}` : "4 / 5";
  return (
    <LoadingShape label="Loading bin profile…">
      <div className="form-layout">
        <Shimmer className="mb-5 h-10 w-40" />
        <div className="grid md:grid-cols-2 gap-8 items-start">
          <Shimmer
            className="ob-profile-photo-skeleton w-full rounded-2xl"
            style={{ "--ob-profile-aspect": aspectRatio } as React.CSSProperties}
          />
          <div className="min-w-0 space-y-5">
            <Shimmer className="h-6 w-24 rounded-full" />
            <Shimmer className="h-10 w-4/5" />
            <Shimmer className="h-4 w-3/5" />
            <Shimmer className="h-4 w-1/3" />
            <div className="space-y-2">
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-5/6" />
              <Shimmer className="h-4 w-1/2" />
            </div>
            <Shimmer className="h-4 w-1/2" />
          </div>
        </div>
      </div>
    </LoadingShape>
  );
}

export function BoardTabsSkeleton({
  count = 4,
  columns = count,
}: {
  count?: number;
  columns?: number;
}) {
  return (
    <div
      className={cn(
        "period-tabs ob-tab-skeleton",
        count === 4 && columns === 2 && "ob-tabs-two-rows",
      )}
      style={{ "--ob-tab-columns": columns } as React.CSSProperties}
      aria-hidden="true"
    >
      {Array.from({ length: count }, (_, i) => (
        <Shimmer key={i} className="h-10 min-w-0 flex-1 max-w-36 rounded-xl" />
      ))}
    </div>
  );
}

export function RankingSkeleton({
  label = "Finding the most-loved bins…",
  people = false,
  stats = 2,
  compact = false,
  preamble = false,
}: {
  label?: string;
  people?: boolean;
  stats?: number;
  compact?: boolean;
  preamble?: boolean;
}) {
  return (
    <LoadingShape label={label}>
      {preamble && (
        <div className="mb-4 space-y-2">
          <Shimmer className="h-5 w-44 max-w-full" />
          <Shimmer className="h-4 w-56 max-w-full" />
        </div>
      )}
      <div className={compact ? "space-y-2" : ""}>
        {Array.from({ length: 5 }, (_, i) =>
          compact ? (
            <div className="flex items-center gap-3 border-b py-3" key={i}>
              <Shimmer className="h-5 w-1/2 flex-1" />
              <Shimmer className="h-5 w-20" />
            </div>
          ) : people ? (
            <div key={i} className={cn("binfluencer-row", stats === 3 && "binfluencer-row--lover")}>
              <Shimmer className="h-6 w-5 max-w-full" />
              <div className="binfluencer-user">
                <Shimmer className="binfluencer-avatar shrink-0 rounded-full" />
                <Shimmer className="h-4 w-3/5 min-w-0" />
              </div>
              {Array.from({ length: stats }, (_, j) => (
                <div className="min-w-0 space-y-1" key={j}>
                  <Shimmer className="ml-auto h-5 w-7 max-w-full" />
                  <Shimmer className="ml-auto h-3 w-10 max-w-full" />
                </div>
              ))}
            </div>
          ) : (
            <div key={i} className="rank-row binboard-row">
              <Shimmer className="h-6 w-5 max-w-full" />
              <Shimmer className="rank-photo-placeholder" />
              <div className="min-w-0 space-y-2">
                <Shimmer className="h-5 w-4/5" />
                <Shimmer className="h-3 w-3/5" />
              </div>
              <div className="space-y-1">
                <Shimmer className="ml-auto h-5 w-8" />
                <Shimmer className="ml-auto h-3 w-12 max-w-full" />
              </div>
            </div>
          ),
        )}
      </div>
    </LoadingShape>
  );
}

export function AchievementsSkeleton({ publicView = false }: { publicView?: boolean }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-bold">
        {publicView ? "Earned badges" : "Your badge collection"}
      </h2>
      <LoadingShape label="Loading badges…">
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex gap-3 rounded-xl border bg-card p-3">
              <Shimmer className="size-16 shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <Shimmer className="h-5 w-2/3" />
                <Shimmer className="h-3 w-full" />
                <Shimmer className="h-3 w-3/4" />
                {!publicView && <Shimmer className="h-2 w-4/5 rounded-full" />}
              </div>
            </div>
          ))}
        </div>
      </LoadingShape>
    </section>
  );
}

export function CollectionSkeleton() {
  return (
    <LoadingShape label="Finding bins in this collection…">
      <section className="min-w-0 space-y-4">
        <Shimmer className="h-11 w-36" />
        <header className="space-y-1">
          <Shimmer className="h-8 w-3/4" />
          <Shimmer className="h-5 w-32" />
        </header>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="min-w-0 overflow-hidden rounded-xl border bg-card">
              <Shimmer className="aspect-square w-full rounded-none" />
              <div className="space-y-1 p-2 sm:p-3">
                <Shimmer className="h-5 w-3/4" />
                <Shimmer className="h-4 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </LoadingShape>
  );
}
