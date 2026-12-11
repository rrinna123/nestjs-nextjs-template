import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";

export function PagePlaceholder({
  title,
  description = "Этот раздел подготовлен для дальнейшей разработки.",
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="space-y-5">
      <PageHeader title={title} description="Football Stats" />
      <Card className="p-6 sm:p-8">
        <div className="mx-auto max-w-xl space-y-2 text-center">
          <p className="text-base font-semibold">Раздел готов к наполнению</p>
          <p className="text-sm leading-6 text-muted-foreground">{description}</p>
        </div>
      </Card>
    </div>
  );
}
