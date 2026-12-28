import { PhotoImage } from "@/components/photo-image";
import { AnimatedScore } from "@/components/animated-score";
import { useScoreGroup } from "@/hooks/use-score-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { useCallback, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Earth, MapPin, Stamp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import { SocialCardSharing } from "@/components/achievement-sharing";
import { engagementRpc } from "@/lib/engagement";
import {
  flag,
  passportDate,
  passportSummary,
  passportTitle,
  type Passport,
} from "@/lib/bin-passport";

export function BinPassport({ username, own = false }: { username: string; own?: boolean }) {
  const q = useQuery({
    queryKey: ["bin-passport", username],
    queryFn: () => engagementRpc<Passport | null>("ob_bin_passport", { p_username: username }),
    staleTime: 0,
  });
  if (q.isPending) return <Loading label="Stamping the passport…" />;
  if (q.isError)
    return (
      <ErrorState message="Couldn’t load the bin passport." onRetry={() => void q.refetch()} />
    );
  if (!q.data) return null;
  return (
    <PassportContents
      key={username}
      passport={q.data}
      own={own}
      revision={q.dataUpdatedAt}
      settled={q.isSuccess && !q.isFetching}
    />
  );
}
function PassportContents({
  passport,
  own,
  revision,
  settled,
}: {
  passport: Passport;
  own: boolean;
  revision: number;
  settled: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const scores = useScoreGroup<HTMLElement>(
    "passport:" + passport.username,
    revision,
    settled,
    own,
  );
  const summary = passportSummary(passport);
  const title = passportTitle(passport.stamps.length);
  const description =
    summary.countries +
    " / " +
    summary.total +
    " checklist countries · " +
    summary.continents +
    " / 6 populated continents · " +
    passport.totalBins +
    " approved bins";
  const generate = useCallback(async () => {
    const { generatePassportCard } = await import("@/lib/passport-card");
    return generatePassportCard(passport);
  }, [passport]);
  const selectedStamp = passport.stamps.find((s) => s.code === selected);
  return (
    <section ref={scores} className="space-y-5" aria-label="Bin Passport">
      <div className="space-y-2 rounded-2xl border bg-[#30243a] p-6 text-center text-white">
        <svg
          viewBox="0 0 64 64"
          xmlns="http://www.w3.org/2000/svg"
          className="mx-auto h-20 w-20"
          aria-hidden="true"
        >
          <rect x="2" y="2" width="60" height="60" rx="16" fill="#ffe6ef" />
          <Earth x={12} y={12} width={40} height={40} color="#30243a" strokeWidth={1.6} />
        </svg>
        <h2 className="text-3xl text-white">Bin Passport</h2>
        <p className="text-sm text-[#ffb6d0]">International licence to flirt with rubbish</p>
        <p>@{passport.username}</p>
        <h3 className="text-xl text-white">{title}</h3>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { n: passport.stamps.length, l: "Stamps" },
          { n: summary.cities, l: "Towns & cities" },
          { n: passport.totalBins, l: "Approved bins" },
        ].map((s) => (
          <div key={s.l} className="rounded-xl border bg-card p-2">
            <strong className="block text-2xl">
              <AnimatedScore id={s.l} value={s.n} />
            </strong>
            <span className="text-xs">{s.l}</span>
          </div>
        ))}
      </div>
      {!passport.stamps.length && (
        <div className="empty-state">
          <Stamp size={36} className="text-primary" />
          <h3>Passport looking a little lonely?</h3>
          <p>
            {own
              ? "Send us your first bin pic. An approved upload earns your first stamp."
              : "No recognised country stamps yet."}
          </p>
          {own && (
            <Button asChild>
              <Link to="/upload">Put a bin on the map</Link>
            </Button>
          )}
        </div>
      )}
      {!!passport.stamps.length && (
        <>
          <h3 className="text-xl">Passport stamps</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {passport.stamps.map((s) => (
              <button
                key={s.code}
                type="button"
                aria-pressed={selected === s.code}
                onClick={() => setSelected(selected === s.code ? null : s.code)}
                className={
                  "space-y-1 rounded-xl border-2 border-dashed bg-card p-3 text-center " +
                  (selected === s.code ? "border-primary" : "border-primary/40")
                }
              >
                <span className="block text-xs font-bold text-foreground">BIN THERE</span>
                <span className="block text-4xl" aria-hidden="true">
                  {flag(s.code)}
                </span>
                <strong className="block">{s.name}</strong>
                <span className="block text-xs">
                  {s.total} {s.total === 1 ? "bin" : "bins"}
                  {!s.required ? " · Bonus stamp" : ""}
                </span>
                <span className="block text-xs text-muted-foreground">{passportDate(s)}</span>
              </button>
            ))}
          </div>
          {selectedStamp && (
            <div className="space-y-3 rounded-xl border p-3">
              <h3 className="text-lg">Bins in {selectedStamp.name}</h3>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {passport.bins
                  .filter((b) => b.code === selected)
                  .map((b) => (
                    <BinProfileLink
                      source="passport"
                      key={b.id}
                      to="/bin/$id"
                      params={{ id: b.id }}
                      className="overflow-hidden rounded-xl border bg-card"
                    >
                      <PhotoImage
                        className="aspect-square w-full object-cover"
                        src={"/api/public/bin-photo/" + b.id + "?size=thumbnail"}
                        alt={b.title}
                        loading="lazy"
                      />
                      <span className="block p-2 text-sm">
                        {b.title}
                        <small className="block text-muted-foreground">{b.city}</small>
                      </span>
                    </BinProfileLink>
                  ))}
              </div>
            </div>
          )}
        </>
      )}
      {!!passport.unrecognised && (
        <p className="text-sm text-muted-foreground">
          {passport.unrecognised} approved {passport.unrecognised === 1 ? "bin has" : "bins have"} a
          country we couldn’t match to the passport. {own ? "Check the location in My Bins." : ""}
        </p>
      )}
      <div className="space-y-3 rounded-xl border bg-card p-4">
        <h3 className="text-xl">World domination</h3>
        <p className="text-sm">
          <AnimatedScore id="countries" value={summary.countries} /> / {summary.total} checklist
          countries · <AnimatedScore id="continents" value={summary.continents} /> / 6 populated
          continents
        </p>
        <progress
          className="achievement-progress passport-progress"
          value={summary.countries}
          max={summary.total}
          aria-label="World checklist progress"
        />
        {summary.progress.map((p) => (
          <details key={p.key} className="space-y-1 border-t pt-2">
            <summary className="cursor-pointer text-sm font-medium">
              {p.label} — {p.count}/{p.total}
              {p.count === p.total ? " · Complete!" : p.visited ? " · Bin there!" : ""}
              <progress
                className="achievement-progress passport-progress mt-2 mb-1"
                value={p.count}
                max={p.total}
                aria-label={p.label + " country checklist"}
              />
            </summary>
            {p.missing.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Still to spot: {p.missing.map((c) => c.name).join(", ")}
              </p>
            )}
          </details>
        ))}
        <p className="text-sm">
          Antarctica bonus: {summary.antarctica ? "Stamped!" : "Not yet stamped"}
        </p>
        <p className="text-xs text-muted-foreground">
          The 195-country checklist uses UN members and observer states, grouped geographically.
          Other territories earn bonus stamps. Antarctica is optional for the country checklist and
          the six-continent award, but required for all seven continents. Progress reflects
          currently approved uploads, not personal travel history.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <Link to="/map" search={{ passport: passport.username }}>
            <MapPin aria-hidden="true" /> {own ? "My bin map" : "View bin map"}
          </Link>
        </Button>
        {own && !!passport.stamps.length && (
          <SocialCardSharing
            name={title}
            caption={`My OnlyBins passport: ${description}. International licence to flirt with rubbish! https://onlybins.app #OnlyBins #BinPassport`}
            generate={generate}
            trigger="Share my Bin Passport"
            heading="Share your bin travels"
          />
        )}
      </div>
    </section>
  );
}
