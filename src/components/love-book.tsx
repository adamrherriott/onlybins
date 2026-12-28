import { PhotoImage } from "@/components/photo-image";
import { AnimatedScore } from "@/components/animated-score";
import { useScoreGroup } from "@/hooks/use-score-motion";
import { BinProfileLink } from "@/components/bin-profile-link";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState, Loading } from "@/components/onlybins";
import { categoryLabel, friendlyError } from "@/lib/bins";
import { filterLovedBins, type LoveBookSort } from "@/lib/love-book";
import { getLoveBook } from "@/lib/love-book.functions";

const PAGE_SIZE = 24;
const selectClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";

export function LoveBook({ userId }: { userId: string }) {
  const loadBook = useServerFn(getLoveBook);
  const book = useQuery({
    queryKey: ["love-book", userId],
    queryFn: () => loadBook(),
    gcTime: 0,
  });
  const [sort, setSort] = useState<LoveBookSort>("recent");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(0);

  const all = book.data ?? [];
  const scores = useScoreGroup<HTMLElement>(
    "my:loved",
    book.dataUpdatedAt,
    book.isSuccess && !book.isFetching,
    true,
  );
  const countries = [...new Set(all.map((bin) => bin.country).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "en-GB"),
  );
  const categories = [...new Set(all.map((bin) => bin.category))].sort((a, b) =>
    categoryLabel(a).localeCompare(categoryLabel(b), "en-GB"),
  );
  const filtered = filterLovedBins(all, { country, category, sort });
  const lastPage = Math.max(0, Math.ceil(filtered.length / PAGE_SIZE) - 1);
  const currentPage = Math.min(page, lastPage);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <section ref={scores} aria-labelledby="love-book-title" className="space-y-4">
      <h2 id="love-book-title" className="text-2xl">
        My Little Black Bin Book
      </h2>
      <p className="text-muted-foreground">
        Because some bins are worth a second date. Your private collection of bins you've loved.
      </p>
      {book.isPending ? (
        <Loading label="Finding your favourites…" />
      ) : book.isError ? (
        <ErrorState message={friendlyError(book.error)} onRetry={() => void book.refetch()} />
      ) : !all.length ? (
        <div className="empty-state">
          <Heart className="text-primary" size={40} aria-hidden="true" />
          <h3>Your little black bin book is looking rather empty.</h3>
          <p>Time to put yourself out there!</p>
          <Button asChild>
            <Link to="/">Discover bins</Link>
          </Button>
        </div>
      ) : (
        <>
          <p className="flex items-center gap-2 font-semibold text-primary">
            <Heart size={18} fill="currentColor" aria-hidden="true" />
            <AnimatedScore id="loved" value={all.length} /> {all.length === 1 ? "bin" : "bins"}{" "}
            you've loved
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span>Sort by</span>
              <select
                className={selectClass}
                value={sort}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "recent" || value === "oldest" || value === "alphabetical") {
                    setSort(value);
                    setPage(0);
                  }
                }}
              >
                <option value="recent">Recently loved</option>
                <option value="oldest">Oldest loved</option>
                <option value="alphabetical">Alphabetical (A–Z)</option>
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span>Country</span>
              <select
                className={selectClass}
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All countries</option>
                {countries.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span>Category</span>
              <select
                className={selectClass}
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All categories</option>
                {categories.map((value) => (
                  <option key={value} value={value}>
                    {categoryLabel(value)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {(country || category) && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-muted-foreground">
                {filtered.length} matching {filtered.length === 1 ? "bin" : "bins"}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setCountry("");
                  setCategory("");
                  setPage(0);
                }}
              >
                Clear filters
              </Button>
            </div>
          )}
          {visible.length ? (
            <div className="bin-grid">
              {visible.map((bin) => (
                <BinProfileLink
                  source="love-book"
                  key={bin.id}
                  to="/bin/$id"
                  params={{ id: bin.id }}
                  className="grid-bin"
                >
                  <PhotoImage
                    src={`/api/public/bin-photo/${encodeURIComponent(bin.id)}?size=thumbnail`}
                    alt={bin.title}
                    loading="lazy"
                    decoding="async"
                  />
                  <div>
                    <strong>{bin.title}</strong>
                    <p>{[bin.city, bin.country].filter(Boolean).join(", ")}</p>
                    <p>{categoryLabel(bin.category)}</p>
                    <p className="flex items-center gap-1 text-primary">
                      <Heart size={13} fill="currentColor" aria-hidden="true" /> Loved
                    </p>
                  </div>
                </BinProfileLink>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <h3>No matches this time.</h3>
              <p>Try another country or category.</p>
            </div>
          )}
          {lastPage > 0 && (
            <nav
              aria-label="Loved bins pages"
              className="flex flex-wrap items-center justify-between gap-2"
            >
              <Button
                variant="outline"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage + 1} of {lastPage + 1}
              </span>
              <Button
                variant="outline"
                disabled={currentPage >= lastPage}
                onClick={() => setPage(currentPage + 1)}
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
