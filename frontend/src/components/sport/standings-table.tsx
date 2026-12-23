import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TeamCrest } from "./team-crest";
import type { StandingRow } from "@/types/football";

export function StandingsTable({ rows }: { rows: StandingRow[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">#</TableHead>
            <TableHead>Команда</TableHead>
            <TableHead className="text-center">И</TableHead>
            <TableHead className="text-center">В</TableHead>
            <TableHead className="text-center">Н</TableHead>
            <TableHead className="text-center">П</TableHead>
            <TableHead className="text-center">Мячи</TableHead>
            <TableHead className="text-center font-bold">О</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.team.id}>
              <TableCell className="font-medium tabular-nums">{r.position}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <TeamCrest team={r.team} size="sm" />
                  <Link href={`/teams/${r.team.id}`} className="whitespace-nowrap hover:text-primary hover:underline">{r.team.name}</Link>
                </div>
              </TableCell>
              <TableCell className="text-center tabular-nums">{r.played}</TableCell>
              <TableCell className="text-center tabular-nums">{r.won}</TableCell>
              <TableCell className="text-center tabular-nums">{r.drawn}</TableCell>
              <TableCell className="text-center tabular-nums">{r.lost}</TableCell>
              <TableCell className="text-center tabular-nums">{r.goalsFor}:{r.goalsAgainst}</TableCell>
              <TableCell className="text-center font-bold tabular-nums">{r.points}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}