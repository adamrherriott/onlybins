import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { SecretTap } from "@/components/easter-eggs";
import { PageHeading } from "@/components/onlybins";
import { pageHead, SITE_URL } from "@/lib/seo";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/about")({
  head: () =>
    pageHead(
      "About – the free bin spotting and bin dating app",
      "What is OnlyBins? Meet the free bin spotting community: share bin photos, swipe Love or Pass, and discover the world’s most-loved bins.",
      {
        path: "/about",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "AboutPage",
          "@id": `${SITE_URL}/about#page`,
          url: `${SITE_URL}/about`,
          name: "About OnlyBins",
          isPartOf: { "@id": `${SITE_URL}/#website` },
          about: { "@id": `${SITE_URL}/#app` },
          inLanguage: "en-GB",
        },
      },
    ),
  component: About,
});

function About() {
  return (
    <article className="mx-auto max-w-3xl pb-8">
      <PageHeading
        title={BRAND.photographyTagline}
        subtitle="Meet OnlyBins: the free, ad-free community for bin lovers and bin spotters."
        badge={
          <SecretTap
            taps={7}
            label="OnlyBins bin icon"
            message="Stop flirting with the logo. It’s taken."
            className="brand-icon shrink-0 focus-visible:outline-2"
          >
            <Trash2 strokeWidth={2.2} aria-hidden="true" />
          </SecretTap>
        }
      />
      <section className="space-y-4 leading-relaxed" aria-labelledby="what-is-onlybins">
        <h2 id="what-is-onlybins" className="text-2xl">
          What is OnlyBins?
        </h2>
        <p>
          OnlyBins is a free, ad-free web app where people share photos of bins from around the
          world and vote on their favourites. Think Tinder for bins: swipe right to Love a bin, or
          left to Pass. Your next bin crush could be a wheelie bin, an unusually good recycling
          station or a reverse vending machine with a certain something.
        </p>
        <p>
          If your holiday camera roll has more bins than landmarks, you’ll probably fit right in.
          Waste and recycling professionals, design enthusiasts and anyone who has ever said “look
          at that bin” are welcome.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link to="/">Discover bins</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/auth">Join OnlyBins</Link>
          </Button>
        </div>
      </section>

      <section className="mt-10 space-y-4 leading-relaxed" aria-labelledby="why-not-binder">
        <h2 id="why-not-binder" className="text-2xl">
          Why didn’t you call it Binder?
        </h2>
        <p>
          Binder was the obvious choice, but too obvious. We went with OnlyBins because some bins
          deserve their own fan club.
        </p>
      </section>

      <section className="mt-10 space-y-4 leading-relaxed" aria-labelledby="how-onlybins-works">
        <h2 id="how-onlybins-works" className="text-2xl">
          How does OnlyBins work?
        </h2>
        <p className="font-semibold">{BRAND.journey}</p>
        <ol className="list-decimal space-y-3 pl-6">
          <li>
            <strong>Have a look around.</strong> Browse the public gallery and open a bin’s profile
            to see its photo, caption and location.
          </li>
          <li>
            <strong>Find your type.</strong> Create an account, confirm your email and sign in.
            Swipe right to Love a bin, or left to Pass. You can also vote from an individual bin’s
            profile.
          </li>
          <li>
            <strong>Share your own bin pics.</strong> Upload a photo, give it a title and caption,
            and add its location and category. Every submission is reviewed before it appears
            publicly.
          </li>
          <li>
            <strong>See who’s getting the love.</strong> Visit{" "}
            <Link to="/binboard" search={{ period: "weekly" }} className="underline">
              the Binboard
            </Link>{" "}
            for the most-loved bins, or meet the community’s keenest spotters and voters on the{" "}
            <Link
              to="/binfluencers"
              search={{ period: "weekly", sort: "lover" }}
              className="underline"
            >
              Binfluencers
            </Link>
            .
          </li>
          <li>
            <strong>Spread the love.</strong> Share a link to your favourite approved bin or
            download a shareable bin card, achievement card or Bin Passport card.
          </li>
        </ol>
      </section>

      <section className="mt-10 space-y-4 leading-relaxed" aria-labelledby="onlybins-explore">
        <h2 id="onlybins-explore" className="text-2xl">
          There’s plenty more bins in the sea
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [
              "World of bins",
              "Spin the interactive globe, browse bin photos by country, city or bin type and try a Blind Date with a random bin.",
            ],
            ["Speed Dating", "Pick your favourite of two bins, with up to 20 dates a day."],
            ["Loved Bins", "Revisit the bins you’ve loved in your private little black bin book."],
            [
              "My Bin Type",
              "Cast 20 Discover votes to unlock a personality based on your voting habits.",
            ],
            [
              "Bin Passport",
              "Collect country stamps from your approved uploads, see your own bin map and share your travels.",
            ],
            [
              "Achievements",
              "Unlock badges for spotting, swiping and exploring, and share your earned achievements.",
            ],
          ].map(([title, description]) => (
            <div key={title} className="rounded-xl border bg-card p-4">
              <h3 className="text-lg">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link to="/map">Explore the map</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/speed-dating">Try Speed Dating</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/my-onlybins">My OnlyBins</Link>
          </Button>
        </div>
      </section>

      <section className="mt-10 space-y-6 leading-relaxed" aria-labelledby="onlybins-questions">
        <h2 id="onlybins-questions" className="text-2xl">
          A few questions before you swipe
        </h2>
        <div>
          <h3 className="text-xl">What is bin spotting?</h3>
          <p className="mt-2">
            Bin spotting is the hobby of noticing and photographing interesting bins, from unusual
            street bins to clever recycling stations. On OnlyBins you can share those finds,
            discover other people’s photos and explore the{" "}
            <Link to="/map" search={{}} className="underline">
              World Bin Map
            </Link>
            .
          </p>
        </div>
        <div>
          <h3 className="text-xl">Is OnlyBins free?</h3>
          <p className="mt-2">
            Yes. OnlyBins is free to browse and join, with no adverts or paid memberships. Optional
            tips help support the project. Your love of bins is the only commitment we’re looking
            for.
          </p>
        </div>
        <div>
          <h3 className="text-xl">Do I need an account?</h3>
          <p className="mt-2">
            You can browse approved bin photos, open public bin profiles and read the leaderboards
            without signing up. To vote or upload a photo, you need an account with a verified email
            address. OnlyBins is for adults aged 18 and over.
          </p>
        </div>
        <div>
          <h3 className="text-xl">Can I install OnlyBins on my phone?</h3>
          <p className="mt-2">
            Yes. Open OnlyBins in your browser and select <strong>Install OnlyBins</strong> in the
            header. Supported browsers offer an installation prompt; otherwise the button shows
            instructions. On iPhone or iPad, use Safari’s Share menu and choose{" "}
            <strong>Add to Home Screen</strong>. You can also use OnlyBins in a browser on your
            phone or computer.
          </p>
        </div>
        <div>
          <h3 className="text-xl">Is this an actual dating app?</h3>
          <p className="mt-2">
            The bins get the attention here. OnlyBins uses dating-app jokes and swiping to celebrate
            good bins; it doesn’t match people for dates. Single-stream and ready to mingle is very
            much a bin thing.
          </p>
        </div>
        <div>
          <h3 className="text-xl">What kinds of bins can I upload?</h3>
          <p className="mt-2">
            Recycling, general waste and food waste bins, multi-stream stations, bin stores, bring
            banks, reverse vending machines, bin trucks and unusual finds all have a place here.
            Upload photos you have the right to share and follow the{" "}
            <Link to="/terms" className="underline">
              Terms of Use
            </Link>
            .
          </p>
        </div>
        <div>
          <h3 className="text-xl">What’s the difference between Discover and Speed Dating?</h3>
          <p className="mt-2">
            Discover lets you Love or Pass on individual bins. Speed Dating asks you to choose
            between two bins, with a separate leaderboard and up to 20 dates per day.
          </p>
        </div>
        <div>
          <h3 className="text-xl">How do I earn Bin Passport stamps?</h3>
          <p className="mt-2">
            Your approved uploads earn stamps for the countries where the bins were spotted. The
            checklist has 195 countries, with additional territories and Antarctica as bonus stamps.
            Your passport reflects your approved uploads, not your personal travel history.
          </p>
        </div>
        <div>
          <h3 className="text-xl">Who can see my activity?</h3>
          <p className="mt-2">
            Your Loved Bins and My Bin Type are private to your account. Approved bin photos, public
            profile information, Bin Passport and earned public achievements can be seen by other
            visitors. You choose whether to share a card outside OnlyBins.
          </p>
        </div>
        <div>
          <h3 className="text-xl">Can I use OnlyBins to check local recycling rules?</h3>
          <p className="mt-2">
            Photos and locations are contributed by the community. They show bins people have
            spotted, rather than verified guidance on what to recycle or where a bin remains
            available. Check your council or waste service for current recycling and collection
            information.
          </p>
        </div>
      </section>

      <section className="mt-10 space-y-4 leading-relaxed" aria-labelledby="onlybins-creator">
        <h2 id="onlybins-creator" className="text-2xl">
          Who made OnlyBins?
        </h2>
        <p>
          OnlyBins was created by Adam Herriott, a waste and recycling professional who spent a
          disproportionate amount of his spare time making an app for people who photograph bins. It
          is a personal project, independent of his day job.
        </p>
        <p>
          For interviews and media enquiries, visit our{" "}
          <Link to="/press" className="underline">
            press and media page
          </Link>
          .
        </p>
        <p>
          Questions or suggestions? Email{" "}
          <a href="mailto:support@onlybins.app" className="underline">
            support@onlybins.app
          </a>
          . You can read how personal information is handled in the{" "}
          <Link to="/privacy" className="underline">
            Privacy Notice
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
