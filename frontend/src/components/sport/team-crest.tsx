import { cn } from "@/lib/utils";
import type { TeamShort } from "@/types/football";

const sizes = {
  sm: "h-6 w-6 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-16 w-16 text-base",
};

export function TeamCrest({
  team,
  size = "md",
}: {
  team: TeamShort;
  size?: keyof typeof sizes;
}) {
  return team.logoUrl ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={team.logoUrl}
      alt={team.name}
      className={cn("object-contain", sizes[size])}
    />
  ) : (
    <span
      aria-label={team.name}
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-muted font-bold text-muted-foreground",
        sizes[size],
      )}
    >
      {team.shortName.slice(0, 3).toUpperCase()}
    </span>
  );
}