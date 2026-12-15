import { createFileRoute } from "@tanstack/react-router";
import { BinPassport } from "@/components/bin-passport";
import { BadgeCollection } from "@/components/achievements";
import { PageHeading } from "@/components/onlybins";
export const Route = createFileRoute("/profile/$username")({ component: Profile });
function Profile() {
  const { username } = Route.useParams();
  return (
    <>
      <PageHeading title={"@" + username} subtitle="Public OnlyBins profile" />
      <div className="space-y-8">
        <BinPassport username={username} />
        <BadgeCollection username={username} publicView />
      </div>
    </>
  );
}
