import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function LoadingState({ label = "Загрузка данных..." }: { label?: string }) {
  return (
    <Card className="space-y-3 p-5" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-4/5" />
    </Card>
  );
}

export function EmptyState({
  title = "Нет данных",
  description = "Здесь пока ничего нет.",
  children,
}: {
  title?: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="gap-0 p-6 text-center">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      {children}
    </Card>
  );
}

export function ErrorState({
  title = "Не удалось загрузить данные",
  description = "Попробуйте обновить страницу позже.",
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <Card className="gap-0 p-6 ring-danger/30" role="alert">
      <h2 className="font-semibold text-danger">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-3 w-fit" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </Card>
  );
}
