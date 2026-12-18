// Separate banks keep the jokes appropriate to the stage of the date.
export const datePhrases = {
  early: [
    "Love at first sight?",
    "Two bins. One heart.",
    "Anyone wheelie special?",
    "What’s your bin type?",
    "Fancy a bit of rubbish romance?",
    "First impressions count.",
    "Who’s your wheelie good catch?",
    "Is that love in the air?",
    "Looking for a bin with benefits?",
    "Let the rubbish romance begin.",
  ],
  middle: [
    "Trust your bin-stincts.",
    "Feeling a spark?",
    "Which bin makes your heart wheelie?",
    "Is one a keeper?",
    "Follow your heart.",
    "Who would you take home?",
    "Any chemistry in the recycling?",
    "Time to sort your feelings.",
    "Which one has the X-bin factor?",
    "A little crush never hurt.",
  ],
  late: [
    "Don’t bottle it!",
    "Love waits for no bin.",
    "Make your move!",
    "Commitment issues?",
    "Don’t leave them hanging!",
    "Time is wheelie ticking!",
    "It’s now or never, bin lover.",
    "Last chance for love!",
    "Quick, before collection day!",
    "Go with your gut. Or your gut-bin.",
  ],
  expired: [
    "Playing hard to get?",
    "A second chance at rubbish romance?",
    "Love deserves another go.",
    "Change of heart?",
    "Not quite ready to commit?",
    "Shall we give it another spin?",
    "Don’t dump them just yet.",
    "One more shot at bin-nection?",
  ],
  retried: [
    "Back for seconds!",
    "The bins have forgiven you.",
    "Let’s try that again, you flirt.",
    "Second time’s a charm.",
    "Recycling this romance.",
    "One more dance with the bins.",
  ],
  saved: [
    "One loved. One dumped. Brutal.",
    "You’ve bin matched!",
    "A wheelie good choice!",
    "Another one bites the dustbin.",
    "Love is in the bin.",
    "Well, that’s one bin’s evening ruined.",
    "That’s a rubbish romance in the making.",
    "Someone’s feeling loved.",
    "A little less lonely in the landfill.",
    "You’ve made a bin’s day.",
  ],
  quick: [
    "Love at first sight!",
    "When you know, you know.",
    "That was wheelie quick!",
    "Straight to the heart.",
    "No messing about with rubbish.",
    "Instant bin-nection!",
    "Someone’s got a type.",
    "A whirlwind bin romance!",
  ],
  missed: [
    "Ghosted!",
    "It wasn’t meant to bin.",
    "Missed bin-nection!",
    "The one that got away.",
    "Two bins. Zero sparks.",
    "Left on read. Devastating.",
    "No love in the landfill today.",
    "And just like that, they’re bin and gone.",
    "Taking out the trash can wait.",
    "That date went straight to waste.",
  ],
} as const;

export type DatePhraseStage = keyof typeof datePhrases;
export const DATE_DURATION_MS = 5_000;
export const QUICK_DATE_MS = 1_000;
export const DATE_WARNING_SECONDS = 2;
// Random starting offset + sequential selection prevents repeated phrases in
// adjacent dates, including a retried pairing.
export function datePhrase(stage: DatePhraseStage, offset: number, sequence: number) {
  const bank = datePhrases[stage];
  return bank[(offset + sequence) % bank.length]!;
}
