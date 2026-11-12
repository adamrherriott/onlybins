import { createFileRoute, Link } from '@tanstack/react-router';
import { Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/onlybins';
import { pageHead } from '@/lib/bins';

export const Route = createFileRoute('/binboard')({ head: () => pageHead('The Binboard', 'Meet the finest bins. The OnlyBins leaderboard opens soon.'), component: Binboard });
function Binboard() {
  return <><PageHeading title="The Binboard" subtitle="Good bins. Great expectations." /><div className="empty-state"><Trophy size={45} className="text-secondary" /><h2>A podium waiting for its stars.</h2><p>Voting and the leaderboard open soon. Until then, share your finest bins.</p><Button asChild><Link to="/">Browse bins</Link></Button></div></>;
}
