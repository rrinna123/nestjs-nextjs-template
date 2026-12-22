"use client";

import { useEffect } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { useApi } from "@/hooks/use-api";
import type { ModelCatalog, ModelVersion, Page } from "@/lib/api/types";
import { DataCard } from "./data-card";
import { NewVersionForm } from "./new-version-form";
import { RecentPredictions } from "./recent-predictions";
import { RunsSection } from "./runs-section";
import { VersionsSection } from "./versions-section";

export function ModelsView() {
  const catalog = useApi<ModelCatalog>("/admin/models/catalog");
  const versions = useApi<Page<ModelVersion>>("/admin/models?limit=20");
  const isTraining = versions.data?.items.some((item) => item.status === "training") ?? false;
  const { reload } = versions;

  useEffect(() => {
    if (!isTraining) return;
    const timer = setInterval(reload, 1500);
    return () => clearInterval(timer);
  }, [isTraining, reload]);

  return (
    <div className="space-y-10">
      <PageHeader
        title="Модели прогнозов"
        description="Модель оценивает силу атаки и защиты команд по прошлым матчам и считает вероятности счёта по распределению Пуассона."
      />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <DataCard catalog={catalog} />
        <NewVersionForm catalog={catalog.data} disabled={isTraining} onCreated={reload} />
      </div>
      <VersionsSection versions={versions} />
      <RunsSection hasActiveModel={versions.data?.items.some((item) => item.isActive) ?? false} />
      <RecentPredictions />
    </div>
  );
}
