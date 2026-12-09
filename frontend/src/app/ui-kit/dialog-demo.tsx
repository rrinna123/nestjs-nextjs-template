"use client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function DialogDemo() {
  return (
    <Dialog>
      <DialogTrigger asChild><Button variant="outline">Открыть модалку</Button></DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Архивировать матч?</DialogTitle>
          <DialogDescription>Матч можно будет восстановить из архива.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline">Отмена</Button>
          <Button variant="danger">Архивировать</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}