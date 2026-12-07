// Browser-safe OnlyBins rules shared by forms and tests.
export const categories = [
  { value: 'recycling', label: 'Recycling' },
  { value: 'general_waste', label: 'General waste' },
  { value: 'food_waste', label: 'Food waste' },
  { value: 'multi_stream', label: 'Multi-stream' },
  { value: 'bin_stores', label: 'Bin stores' },
  { value: 'bring_banks', label: 'Bring banks' },
  { value: 'reverse_vending_machines', label: 'Reverse Vending Machines (RVMs)' },
  { value: 'bin_truck', label: 'Bin Truck' },
  { value: 'unusual_other', label: 'Unusual / Other' },
] as const;
export type CategoryValue = (typeof categories)[number]['value'];
export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'hidden';

export function categoryLabel(value: string) {
  return categories.find(c => c.value === value)?.label ?? value;
}
export const statusLabel: Record<ModerationStatus, string> = {
  pending: 'Awaiting approval', approved: 'Live', rejected: 'Not approved', hidden: 'Hidden by moderators',
};

export function normaliseUsername(value: string) { return value.trim().toLowerCase(); }
export function validateUsername(value: string) {
  const u = normaliseUsername(value);
  if (u.length < 3 || u.length > 30) return 'Usernames are 3–30 characters.';
  if (!/^[a-z0-9_]+$/.test(u)) return 'Use only letters, numbers and underscores.';
  return null;
}
export function validatePassword(value: string) {
  return value.length >= 8 ? null : 'Use at least 8 characters.';
}
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export function validatePhoto(file: Pick<File, 'type' | 'size'>) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG or WebP photograph.';
  if (file.size > MAX_PHOTO_BYTES) return 'Your photograph must be 10 MB or smaller.';
  return null;
}
export type BinFields = { title: string; caption: string; city: string; country: string; category: string };
export function validateBin(f: BinFields) {
  const t = f.title.trim(), city = f.city.trim(), country = f.country.trim();
  if (!t || t.length > 80) return 'Give your bin a name of up to 80 characters.';
  if (!city || city.length > 80) return 'Add the city (up to 80 characters).';
  if (!country || country.length > 80) return 'Add the country (up to 80 characters).';
  if (f.caption.length > 300) return 'Captions are 300 characters or fewer.';
  if (!categories.some(c => c.value === f.category)) return 'Choose a category.';
  return null;
}
export function friendlyError(error: unknown) {
  const msg = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String((error as { message: unknown }).message) : String(error);
  if (/limit reached/i.test(msg)) return msg.replace(/^.*?(\w+ limit reached.*)$/i, '$1') + '. Please try again later.';
  if (/Database error saving new user|duplicate key|profiles_username_key/i.test(msg)) return 'That username is taken. Try another.';
  if (/Invalid login credentials/i.test(msg)) return 'That email and password don’t match.';
  if (/Email not confirmed/i.test(msg)) return 'Please confirm your email first — check your inbox.';
  if (/reports_one_open/i.test(msg)) return 'You’ve already reported this bin.';
  if (/Failed to fetch|NetworkError/i.test(msg)) return 'We couldn’t reach OnlyBins. Check your connection and try again.';
  return msg || 'Something went wrong. Please try again.';
}
export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} · OnlyBins` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · OnlyBins` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}
