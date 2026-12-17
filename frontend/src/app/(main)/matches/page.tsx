import { Suspense } from "react";
import { LoadingState } from "@/components/layout/state-views";
import { MatchesView } from "@/features/matches/matches-view";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState />}>
      <MatchesView />
    </Suspense>
  );
}
