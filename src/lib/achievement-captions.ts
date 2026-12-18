// Keep these keyed by slug: Discover and Speed Dating can have identical badge titles.
const quips: Record<string, string> = {
  "passport-first": "First passport stamp. My international love affair with rubbish begins.",
  "passport-ten": "Ten countries, no strings attached. My bins get around.",
  "passport-25": "Twenty-five countries. My wheelie bin needs frequent flyer miles.",
  "passport-50": "Fifty shades of the world, and every one of them rubbish.",
  "passport-100": "A hundred countries. That’s a whole lot of international rubbish.",
  "passport-six": "Six continents, one true love: bins.",
  "passport-antarctica": "Ice, ice, binny. Even the coldest bins deserve a little love.",
  "passport-seven": "Seven continents. No bin is too far for true love.",
  "passport-africa": "Every checklist country in Africa. I’ve bin loved all over.",
  "passport-asia": "My Asian bin affair is officially continent-wide.",
  "passport-europe": "The ultimate Euro bin trip. Every checklist country, stamped.",
  "passport-north-america": "North America, you’ve wheelie stolen my heart.",
  "passport-south-america": "South America, it’s bin a pleasure.",
  "passport-oceania": "I’ve gone wheelie down under and everywhere else on the Oceania checklist.",
  "passport-world": "195 countries, one obsession. World bin domination is complete.",
  "first-swipe": "It started with a swipe. Now I’m in a committed relationship with rubbish.",
  "first-base":
    "Ten loves in and we’ve already reached First Base. Things are moving wheelie fast.",
  cherry: "My first bin pic has been approved. There’s no going back now.",
  "bin-there": "Ten approved bin pics. Bin there, done that, bought the bin bags.",
  "around-the-block": "Twenty-five bins photographed. I know my way around the block.",
  "fifty-shades": "Fifty shades of waste. Turns out my type is a well-labelled receptacle.",
  "bin-daddy": "A hundred approved bins. You can call me the Bin Daddy.",
  "fussy-flirt": "Fifty bins dumped. My standards are wheelie high.",
  "its-bin": "Ten bins have been dumped. It’s not them, it’s bin.",
  "taking-out": "I’ve taken out the trash a hundred times. My standards are surprisingly high.",
  "serial-dater": "A hundred Discover loves. My little black bin book is getting rather full.",
  "right-said-fred": "A hundred swipes. I’m too sexy for my wheelie bin.",
  "bin-busy": "Five hundred swipes. Sorry, I’ve bin busy.",
  "want-me": "Fifty loves on my bins. Waste not, want me.",
  absolute: "A hundred loves received. Apparently my rubbish has a fan club.",
  "wheelie-catch": "Ten loves on one bin. What can I say? It’s a wheelie good catch.",
  "playing-field": "Five different bin categories. I’m keeping my recycling options open.",
  borders: "Three countries, one love language: rubbish.",
  distance: "Five countries’ worth of bins. Who says long-distance relationships don’t work?",
  triangle: "Three Bin Battles. Things got a little complicated between the bins and me.",
  "battle-bins": "Ten Bin Battles. Love really is a battlefield.",
  "first-fight":
    "My bin won its first battle. Nothing says romance like a little friendly competition.",
  unbinnable: "Five Bin Battle wins. My rubbish is officially un-binnable.",
  binest: "Bin of the Week! Simply the bin-est, better than all the rest.",
  royalty: "Five Bin of the Week wins. Please address my rubbish as Your Majesty.",
  "wheelie-into-you": "Seven days in a row. I think I’m wheelie into this.",
  "mixed-feelings": "Loved one, dumped another. It’s complicated.",
  "date-first": "First speed date complete. The chemistry was rubbish, in the best possible way.",
  "date-serial": "A hundred speed dates. I might need a bigger little black bin book.",
  "date-block": "Five hundred speed dates. I’ve bin around the block a few times.",
  "date-twenty": "Twenty dates in a day. Even my wheelie bins need a lie-down.",
  "date-streak": "A full dating allowance every day for a week. Commitment issues? Not me.",
  "date-flirt": "A thousand speed dates. Flirting with bins is practically my full-time hobby.",
  "date-rubbish": "My bin won its first date. Irresistible rubbish, apparently.",
  "date-magnet": "One of my bins has won a hundred dates. It’s an absolute bin magnet.",
  "date-first-sight": "Love at first sight. I knew my type before the bin even blinked.",
  "date-ghost": "Ten missed connections. Apparently I’m the ghost in this rubbish romance.",
  "date-last-minute": "I left it until the very last moment. That’s wheelie living on the edge.",
  "date-no-ghosts": "Twenty speed dates, zero ghostings. Every bin got its chance.",
  "date-speed-demon":
    "Twenty dates in under two minutes of decision time. A whirlwind rubbish romance.",
  "date-eligible": "My bin topped the weekly dating board. The most eligible rubbish around.",
};

export function achievementCaption(badge: { slug: string; name: string }): string {
  const quip = Object.prototype.hasOwnProperty.call(quips, badge.slug)
    ? quips[badge.slug]
    : `Another reason to fall head over wheels for rubbish: ${badge.name}!`;
  return `${quip}\n\nI’ve unlocked “${badge.name}” on OnlyBins. 💕\nFind your own bin crush at https://onlybins.app\n\n#OnlyBins #Binfluencer`;
}
