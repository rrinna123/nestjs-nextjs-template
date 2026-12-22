"use client";

import { type FormEvent, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useSubmit } from "@/hooks/use-submit";
import { api } from "@/lib/api/client";
import type { ModelCatalog } from "@/lib/api/types";
import { PARAM_LABELS } from "./labels";

export function NewVersionForm({ catalog, disabled, onCreated }: { catalog?: ModelCatalog; disabled: boolean; onCreated: () => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [activate, setActivate] = useState(false);
  const { pending, error, submit } = useSubmit();
  const models = catalog?.models ?? [];
  const model = models.find((item) => item.code === chosen) ?? models.find((item) => item.code === "dixon_coles") ?? models[0];

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!model) return;
    const params: Record<string, number> = {};
    const errors: Record<string, string> = {};
    for (const [key, raw] of Object.entries(values)) {
      if (!(key in model.defaultParams) || raw.trim() === "") continue;
      const value = Number(raw.replace(",", "."));
      if (Number.isFinite(value)) params[key] = value;
      else errors[key] = "Введите число";
    }
    void submit(async () => {
      await api("/admin/models", { method: "POST", body: { modelCode: model.code, params, activate } });
      setValues({});
      onCreated();
    }, errors);
  }

  return (
    <Card className="p-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        <h2 className="text-lg font-semibold">Новая версия модели</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Версия проверяется на прошлых матчах: каждый матч прогнозируется только по более ранним, затем прогноз сравнивается с результатом.
        </p>
        {error && <Alert tone="error">{error.message}</Alert>}
        {!catalog?.available ? (
          <Alert>Запустите Python-сервис, чтобы обучить модель.</Alert>
        ) : (
          <>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Алгоритм
              <Select value={model?.code} onChange={(event) => { setChosen(event.target.value); setValues({}); }}>
                {models.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
              </Select>
            </label>
            {model && <p className="text-xs leading-5 text-muted-foreground">{model.description}</p>}
            <div className="grid gap-3 sm:grid-cols-3">
              {model && Object.entries(model.defaultParams).map(([key, value]) => (
                <Input
                  key={key}
                  label={PARAM_LABELS[key]?.label ?? key}
                  title={PARAM_LABELS[key]?.hint}
                  inputMode="decimal"
                  placeholder={String(value)}
                  value={values[key] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
                />
              ))}
            </div>
            <Checkbox label="Сделать активной, если обучится" checked={activate} onChange={(event) => setActivate(event.target.checked)} />
            <Button type="submit" loading={pending || disabled}>{disabled ? "Идёт обучение" : "Обучить и проверить"}</Button>
          </>
        )}
      </form>
    </Card>
  );
}
