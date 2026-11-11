import lisbon from '@/assets/lisbon-bin.jpg';
import copenhagen from '@/assets/copenhagen-bin.jpg';
import amsterdam from '@/assets/amsterdam-bin.jpg';

export const categories = ['Recycling', 'General waste', 'Food waste', 'Multi-stream', 'Unusual / Other'];
export type DemoBin = { id: string; title: string; city: string; country: string; category: string; caption: string; image: string; username: string; status: 'approved' | 'pending'; };
export const demoBins: DemoBin[] = [
  { id: 'pretty-in-pink', title: 'Pretty in pink', city: 'Lisbon', country: 'Portugal', category: 'General waste', caption: 'A little Portuguese charm. A lot of main character energy.', image: lisbon, username: 'binthere', status: 'approved' },
  { id: 'hello-sunshine', title: 'Hello, sunshine', city: 'Copenhagen', country: 'Denmark', category: 'General waste', caption: 'Bringing a little sunshine to the daily rubbish run.', image: copenhagen, username: 'rubbishromantic', status: 'approved' },
  { id: 'three-is-company', title: 'Three’s company', city: 'Amsterdam', country: 'Netherlands', category: 'Multi-stream', caption: 'A canal-side trio with impeccable sorting manners.', image: amsterdam, username: 'binthere', status: 'approved' },
];
export function validatePhoto(file: Pick<File, 'type' | 'size'>) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPEG, PNG or WebP photograph.';
  if (file.size > 10 * 1024 * 1024) return 'Your photograph must be 10 MB or smaller.';
  return null;
}
export function canDecide(bin: DemoBin, decisions: Record<string, 'love' | 'pass'>) {
  return bin.status === 'approved' && !decisions[bin.id];
}
export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} · OnlyBins` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} · OnlyBins` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}