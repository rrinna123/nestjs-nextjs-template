"use client";

import { Button } from "@/components/ui/button";

const dialogId = "ui-kit-demo-dialog";

export function DialogDemo() {
  function openDialog() {
    const dialog = document.getElementById(dialogId);
    if (dialog instanceof HTMLDialogElement) dialog.showModal();
  }

  return (
    <div>
      <Button variant="outline" type="button" onClick={openDialog}>
        Открыть модальное окно
      </Button>
      <dialog
        id={dialogId}
        className="w-full max-w-md rounded-xl border border-border bg-card p-0 text-card-foreground shadow-2xl backdrop:bg-black/50"
      >
        <form method="dialog" className="p-6">
          <h3 className="text-lg font-semibold">Архивировать матч?</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Матч можно будет восстановить из архива.
          </p>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button variant="outline" type="submit">
              Отмена
            </Button>
            <Button variant="danger" type="submit">
              Архивировать
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
