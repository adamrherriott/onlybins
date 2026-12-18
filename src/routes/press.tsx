import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Camera,
  Globe,
  HeartHandshake,
  Mail,
  Smartphone,
  Trophy,
  BookHeart,
  Stamp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead, SITE_URL } from "@/lib/seo";
import { BRAND } from "@/lib/brand";

export const Route = createFileRoute("/press")({
  head: () =>
    pageHead(
      "Press & media",
      "Meet OnlyBins, the free dating-inspired app for bin spotters. Information for journalists, creators and anyone who fancies talking rubbish.",
      {
        path: "/press",
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${SITE_URL}/press#page`,
          url: `${SITE_URL}/press`,
          name: "OnlyBins press and media",
          isPartOf: { "@id": `${SITE_URL}/#website` },
          about: { "@id": `${SITE_URL}/#app` },
          inLanguage: "en-GB",
        },
      },
    ),
  component: Press,
});

const features = [
  {
    icon: HeartHandshake,
    title: "Love or Pass",
    text: "Swipe on your favourite bins, or give two bins a head-to-head Speed Dating match.",
  },
  {
    icon: Camera,
    title: "Send a bin pic",
    text: "Photograph a bin, give it a name and submit it for moderation.",
  },
  {
    icon: Globe,
    title: "World of bins",
    text: "Explore bin photos on the interactive globe and let Blind Date pick a random bin.",
  },
  {
    icon: Trophy,
    title: "Meet the Binfluencers",
    text: "Follow The Binboard, celebrate Bin of the Week and unlock shareable achievements.",
  },
  {
    icon: BookHeart,
    title: "Find your bin type",
    text: "Revisit your Loved Bins and unlock a personality based on your Discover votes.",
  },
  {
    icon: Stamp,
    title: "Bin Passport",
    text: "Collect country stamps from approved bin uploads and share a personalised globe of your finds.",
  },
];

function Press() {
  return (
    <article className="mx-auto max-w-3xl space-y-10 pb-8">
      <header className="space-y-4 rounded-2xl border bg-accent p-5 sm:p-8">
        <img src={BRAND.logos.ink} alt="OnlyBins" width={292} height={89} className="h-auto w-44" />
        <p className="text-sm font-semibold uppercase tracking-wider">Press &amp; media</p>
        <h1 className="text-3xl sm:text-4xl">{BRAND.primaryTagline}</h1>
        <p className="leading-relaxed">
          OnlyBins is the free, ad-free, dating-inspired community that gives the weird, wonderful
          and surprisingly photogenic world of bins a little love.
        </p>
        <p className="font-semibold">{BRAND.journey}</p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/">Try OnlyBins</Link>
          </Button>
          <Button asChild variant="outline">
            <a href="mailto:hello@onlybins.app">
              <Mail aria-hidden="true" /> Media enquiries
            </a>
          </Button>
        </div>
      </header>

      <section className="space-y-3 leading-relaxed" aria-labelledby="press-story">
        <h2 id="press-story" className="text-2xl">
          The story behind the rubbish
        </h2>
        <p>
          Think Tinder for bins: swipe right to Love a bin, or left to Pass. OnlyBins brings
          together people who spot interesting bins, photograph them on their travels and appreciate
          the everyday infrastructure most of us walk past without a second glance.
        </p>
        <p>
          From a beautifully designed street bin to an unusual recycling station, it’s a playful way
          to discover how rubbish is collected around the world. It’s not a dating service or a
          recycling directory. The bins get all the attention here.
        </p>
      </section>

      <section className="space-y-4" aria-labelledby="press-features">
        <h2 id="press-features" className="text-2xl">
          What can you do on OnlyBins?
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="space-y-2 rounded-xl border bg-card p-4">
              <Icon className="text-primary" size={25} aria-hidden="true" />
              <h3 className="text-lg">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3 leading-relaxed" aria-labelledby="press-founder">
        <h2 id="press-founder" className="text-2xl">
          Who’s behind OnlyBins?
        </h2>
        <p>
          OnlyBins was created by Adam Herriott, a Chartered Resource &amp; Waste Manager with a
          passion for waste, recycling and photographing interesting bins. It began as a personal
          project combining professional curiosity with a slightly questionable sense of humour.
        </p>
        <p>
          OnlyBins is an independent personal project, not affiliated with Adam’s employer. Adam
          welcomes media enquiries about the app, its development and the world of bin spotting.
        </p>
      </section>

      <section className="space-y-3 leading-relaxed" aria-labelledby="press-facts">
        <h2 id="press-facts" className="text-2xl">
          OnlyBins at a glance
        </h2>
        <dl className="divide-y rounded-xl border bg-card px-4">
          {[
            ["Website", "onlybins.app"],
            ["Creator", "Adam Herriott"],
            ["Price", "Free to browse and join; no adverts or paid memberships"],
            [
              "Availability",
              "Web browser on mobile and desktop; installable web app on supported devices",
            ],
            ["Audience", "Adults aged 18 and over; verified account required to vote or upload"],
            [
              "Community",
              "International bin spotting; submissions are moderated before publication",
            ],
          ].map(([label, value]) => (
            <div key={label} className="grid gap-1 py-3 sm:grid-cols-[9rem_1fr]">
              <dt className="font-semibold">{label}</dt>
              <dd>
                {label === "Website" ? (
                  <a href={SITE_URL} className="underline">
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Smartphone size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          No app store download is required. Open OnlyBins in your browser to get started.
        </p>
      </section>

      <section className="space-y-3 leading-relaxed" aria-labelledby="press-angles">
        <h2 id="press-angles" className="text-2xl">
          Fancy a story that’s a little rubbish?
        </h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>A dating-inspired app where the bins are the stars.</li>
          <li>Why waste professionals and travellers photograph everyday bins.</li>
          <li>How bin design and waste collection differ around the world.</li>
          <li>Building a niche, independent community app around an unexpected hobby.</li>
        </ul>
      </section>

      <section
        className="space-y-3 rounded-2xl border bg-accent p-5 sm:p-6"
        aria-labelledby="press-contact"
      >
        <h2 id="press-contact" className="text-2xl">
          Let’s talk rubbish.
        </h2>
        <p>
          For interviews, features, collaborations or requests for approved images and logos, get in
          touch. We’d love to hear from you.
        </p>
        <Button asChild>
          <a href="mailto:hello@onlybins.app">
            <Mail aria-hidden="true" /> hello@onlybins.app
          </a>
        </Button>
        <p className="text-sm">
          <Link to="/about" className="underline">
            Find out more about OnlyBins
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
