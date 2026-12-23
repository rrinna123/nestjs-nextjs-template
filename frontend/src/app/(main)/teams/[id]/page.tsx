import { TeamView } from "@/features/teams/team-view";

export const metadata = { title: "Команда — Football Stats" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TeamView id={id} />;
}
