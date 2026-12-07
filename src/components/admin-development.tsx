const project =
  "https://chatgpt.com/g/g-p-6af45ca08fe48191b6ccd78aebf5f37e/project";

const outstanding = [
  [1, "World bin map"],
  [21, "Head-to-head voting"],
  [22, "Bring banks category"],
  [26, "Hidden beer clause"],
] as const;

const completed = [
  [2, "Binfluencers board"],
  [3, "Additional categories"],
  [4, "Clickable Discover photos"],
  [5, "Voting on bin pages"],
  [6, "User profile pictures"],
  [7, "Push notifications"],
  [8, "Installable web app"],
  [9, "Binfluencers voting participation ranking"],
  [10, "Ko-fi support card"],
  [11, "App footer"],
  [12, "Bin Lover as the default Binfluencers view"],
  [13, "OnlyBins browser icon"],
  [14, "Terms of use and upload guidelines"],
  [16, "Communications preferences and consent"],
  [18, "Photo zoom and crop during upload"],
  [19, "Open bin profiles from the moderation queue"],
  [20, "My OnlyBins redesign"],
  [23, "Stacked cards on Discover"],
  [24, "Shorter captions on Discover"],
  [25, "Randomised Discover order"],
  [27, "Resend verification email"],
] as const;

export function AdminDevelopment() {
  return (
    <section className="space-y-4" aria-label="Development tracker">
      <p className="text-sm text-muted-foreground">
        Verified entries from the Feature ideas list. The{" "}
        <a className="text-primary underline" href={project}>
          OnlyBins project
        </a>{" "}
        holds the original list and discussion.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { title: "To do", items: outstanding },
          { title: "Completed", items: completed },
        ].map(({ title, items }) => (
          <section key={title} className="rounded-2xl border bg-card p-4">
            <h2 className="mb-3 text-lg font-semibold">{title}</h2>
            <ul className="divide-y">
              {items.map(([number, name]) => (
                <li key={number} className="flex gap-3 py-2 text-sm">
                  <span className="w-8 shrink-0 tabular-nums text-muted-foreground">
                    #{number}
                  </span>
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}
