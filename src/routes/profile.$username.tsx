import { createFileRoute } from "@tanstack/react-router";
import { BadgeCollection } from "@/components/achievements";
import { PageHeading } from "@/components/onlybins";
export const Route = createFileRoute("/profile/$username")({ component: Profile });
function Profile() {
  const { username } = Route.useParams();
  return (
    <>
      <PageHeading title={"@" + username} subtitle="Public OnlyBins profile" />
      <BadgeCollection username={username} publicView />
    </>
  );
}
