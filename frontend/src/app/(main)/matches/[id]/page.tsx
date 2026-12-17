import { MatchAnalytics } from "@/features/matches/match-analytics";

export const metadata = { title: "Аналитика матча — Football Stats" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MatchAnalytics id={id} />;
}
