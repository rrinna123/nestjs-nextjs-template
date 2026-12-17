import { Badge } from "@/components/ui/badge";
import type { MatchCardData } from "@/types/football";

type Props = Pick<MatchCardData, "status" | "minute" | "awaitingResult" | "isAwarded">;

export function MatchStatusBadge({ status, minute, awaitingResult, isAwarded }: Props) {
  if (status === "live") return <Badge variant="live">LIVE{minute ? ` ${minute}′` : ""}</Badge>;
  if (status === "finished") return <Badge>{isAwarded ? "Технический результат" : "Завершён"}</Badge>;
  if (status === "postponed") return <Badge variant="warning">Перенесён</Badge>;
  if (status === "cancelled") return <Badge variant="danger">Отменён</Badge>;
  if (awaitingResult) return <Badge variant="warning">Ждём результат</Badge>;
  return <Badge variant="primary">Запланирован</Badge>;
}
