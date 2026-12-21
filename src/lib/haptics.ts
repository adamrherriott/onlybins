const preferenceKey = "onlybins:haptics";
const patterns = {
  love: 60,
  pass: 35,
  date: [50, 60, 65],
  "date-warning": 35,
  "date-expired": [45, 45, 45],
  achievement: [50, 60, 50, 60, 80],
  upload: 100,
  test: 250,
} satisfies Record<string, number | number[]>;

type HapticEvent = keyof typeof patterns;

// A new vibration replaces the active pattern. Let an achievement finish
// before ordinary action feedback can interrupt it; never queue stale pulses.
let achievementEndsAt = -Infinity;
const achievementDuration = patterns.achievement.reduce((total, ms) => total + ms, 0);

// Honour the switch even if the browser blocks local storage.
let temporaryPreference: boolean | undefined;

export function supportsHaptics() {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

export function hapticsEnabled() {
  if (temporaryPreference !== undefined) return temporaryPreference;
  try {
    return localStorage.getItem(preferenceKey) !== "off";
  } catch {
    return true;
  }
}

export function setHapticsEnabled(enabled: boolean) {
  try {
    localStorage.setItem(preferenceKey, enabled ? "on" : "off");
    temporaryPreference = undefined;
  } catch {
    temporaryPreference = enabled;
  }
}

export function triggerHaptic(event: HapticEvent): boolean {
  if (
    !supportsHaptics() ||
    !hapticsEnabled() ||
    typeof document === "undefined" ||
    document.visibilityState !== "visible" ||
    navigator.userActivation?.hasBeenActive === false ||
    (event !== "achievement" && Date.now() < achievementEndsAt)
  ) {
    return false;
  }
  try {
    const accepted = navigator.vibrate(patterns[event]);
    if (accepted && event === "achievement") {
      achievementEndsAt = Date.now() + achievementDuration;
    }
    return accepted;
  } catch {
    // Feedback is optional; it must never interfere with a saved action.
    return false;
  }
}

const seenAwards = new Set<string>();
const achievementCooldownMs = 5000;
let lastAchievementHaptic = -Infinity;

export function triggerAchievementHaptic(
  userId: string,
  awards: { slug: string; earned: string | null; new: boolean }[],
) {
  let hasNewAward = false;
  for (const award of awards) {
    if (!award.new || !award.earned) continue;
    const key = JSON.stringify([userId, award.slug, award.earned]);
    if (seenAwards.has(key)) continue;
    seenAwards.add(key);
    hasNewAward = true;
  }
  // One celebration for a batch, and no queue of vibrations if awards arrive
  // through closely spaced updates. Mark them seen even when muted.
  if (
    hasNewAward &&
    Date.now() - lastAchievementHaptic >= achievementCooldownMs &&
    triggerHaptic("achievement")
  ) {
    lastAchievementHaptic = Date.now();
  }
}
