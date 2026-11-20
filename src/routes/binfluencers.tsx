import { createFileRoute, Link, useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Crown, Heart, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ErrorState, Loading, PageHeading } from '@/components/onlybins';
import { ProfileAvatar } from '@/components/profile-avatar';
import { friendlyError, pageHead } from '@/lib/bins';
import { binboardPeriods, parseBinboardPeriod } from '@/lib/binboard';
import { binfluencersSorts, parseBinfluencersSort } from '@/lib/binfluencers';
import { binfluencersQueryOptions } from '@/lib/binfluencers-query';

export const Route = createFileRoute('/binfluencers')({
  validateSearch: (search: Record<string, unknown>) => ({
    period: parseBinboardPeriod(search['period']),
    sort: parseBinfluencersSort(search['sort']),
  }),
  loaderDeps: ({ search }) => ({ period: search.period, sort: search.sort }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(binfluencersQueryOptions(deps.period, deps.sort));
  },
  head: () =>
    pageHead(
      'Binfluencers',
      'The people finding the most-loved bins. Weekly, monthly, yearly and all-time OnlyBins rankings.',
    ),
  pendingComponent: () => <Loading label="Finding the Binfluencers…" />,
  errorComponent: BinfluencersError,
  component: Binfluencers,
});

function BinfluencersError({ error }: ErrorComponentProps) {
  const router = useRouter();
  return <ErrorState message={friendlyError(error)} onRetry={() => void router.invalidate()} />;
}

function Binfluencers() {
  const { period, sort } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: people } = useSuspenseQuery(binfluencersQueryOptions(period, sort));
  return (
    <>
      <PageHeading
        title="Binfluencers"
        subtitle="Good bins. Great taste. Meet the people finding them."
      />
      <div
        className="period-tabs binfluencers-periods"
        role="group"
        aria-label="Leaderboard period"
      >
        {binboardPeriods.map((option) => (
          <Button
            key={option.value}
            variant={period === option.value ? 'default' : 'outline'}
            aria-pressed={period === option.value}
            onClick={() => void navigate({ search: { period: option.value, sort } })}
          >
            {option.label}
          </Button>
        ))}
      </div>
      <div className="period-tabs" role="group" aria-label="Rank Binfluencers by">
        {binfluencersSorts.map((option) => (
          <Button
            key={option.value}
            variant={sort === option.value ? 'default' : 'outline'}
            aria-pressed={sort === option.value}
            onClick={() => void navigate({ search: { period, sort: option.value } })}
          >
            {option.value === 'loves' ? <Heart size={16} /> : <Trash2 size={16} />}
            {option.label}
          </Button>
        ))}
      </div>
      <p className="binfluencers-note">
        {period === 'all'
          ? 'All approved uploads and Loves received to date.'
          : 'Both totals are for this UTC calendar period. Older bins can still earn new Loves.'}
      </p>
      {people.length ? (
        <ol
          className="binfluencers-list"
          aria-label={sort === 'loves' ? 'Most-loved bin spotters' : 'Most prolific bin spotters'}
        >
          {people.map((person) => (
            <li key={person.username} className="binfluencer-row">
              <span className="rank-number" aria-label={'Rank ' + person.rank}>
                {person.rank}
              </span>
              <div className="binfluencer-user">
                <ProfileAvatar username={person.username} path={person.avatarPath} />
                <span className="binfluencer-username">@{person.username}</span>
              </div>
              <span className="binfluencer-stat">
                <Trash2 size={15} aria-hidden="true" />
                <strong>{person.binCount.toLocaleString()}</strong>
                <span>{person.binCount === 1 ? 'Bin' : 'Bins'}</span>
              </span>
              <span className="binfluencer-stat">
                <Heart size={15} aria-hidden="true" />
                <strong>{person.loveCount.toLocaleString()}</strong>
                <span>{person.loveCount === 1 ? 'Love' : 'Loves'}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-state">
          <Crown size={45} className="text-secondary" />
          <h2>{sort === 'loves' ? 'No Loves yet.' : 'No approved uploads yet.'}</h2>
          <p>
            {sort === 'loves'
              ? 'No approved bins have received a Love in this period.'
              : 'No bins uploaded in this period are currently approved.'}
          </p>
          <Button asChild>
            <Link to={sort === 'loves' ? '/' : '/upload'}>
              {sort === 'loves' ? 'Discover bins' : 'Upload a bin'}
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}
