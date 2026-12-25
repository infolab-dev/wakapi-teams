import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { SavedReport } from "../../api/types";
import { useSavedReportMutation } from "../../api/queries";
import { duration } from "../../lib/format";
import { savedReportSchema } from "../../forms/schemas";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

export function SavedReports({
  team,
  items,
  person,
  project,
  days,
  total,
  onApply,
}: {
  team: number;
  items?: SavedReport[] | null;
  person: string;
  project: string;
  days: number;
  total: number | null;
  onApply: (view: SavedReport) => void;
}) {
  const views = items || [];
  const saveView = useSavedReportMutation();
  const form = useForm({
    resolver: zodResolver(savedReportSchema),
    defaultValues: { name: "", hours: 0 },
  });
  const name = form.watch("name");
  const hours = Number(form.watch("hours") || 0);

  async function save(remove: boolean) {
    const values = form.getValues();
    const view = {
      team,
      name: values.name.trim(),
      person,
      project,
      days,
      hours: Number(values.hours),
      remove,
    };
    try {
      await saveView.mutateAsync(view);
      if (remove) form.reset({ name: "", hours: 0 });
    } catch {
      // The mutation error is shown below.
    }
  }

  return (
    <>
      <Collapsible className="mt-4 rounded-xl bg-card px-4 py-3 ring-1 ring-foreground/10">
        <CollapsibleTrigger className="cursor-pointer text-sm font-medium">
          Мои отчёты и цели · {views.length}
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-3">
          <nav className="mb-3 flex flex-wrap gap-2">
            {views.map((view) => (
              <Button
                variant="secondary"
                key={view.name}
                onClick={() => {
                  form.reset({ name: view.name, hours: view.hours });
                  onApply(view);
                }}
              >
                {view.name} · {view.days} д.
              </Button>
            ))}
          </nav>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={form.handleSubmit(() => save(false))}
          >
            <Input
              aria-label="Название отчёта"
              maxLength={40}
              placeholder="Название отчёта"
              className="max-w-xs"
              {...form.register("name")}
            />
            <div className="grid gap-1.5">
              <Label htmlFor="goal-hours">Цель, ч</Label>
              <Input
                id="goal-hours"
                type="number"
                min={0}
                max={100000}
                className="w-28"
                {...form.register("hours")}
              />
            </div>
            <Button disabled={!name.trim() || saveView.isPending}>
              Сохранить фильтры
            </Button>
            {views.some((item) => item.name === name) && (
              <Button
                variant="destructive"
                type="button"
                disabled={saveView.isPending}
                onClick={() => save(true)}
              >
                Удалить отчёт
              </Button>
            )}
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            Личная подборка по текущим фильтрам. Ноль отключает цель. Повторное
            сохранение по имени обновляет отчёт.
          </p>
          {saveView.error && (
            <Alert variant="destructive" className="mt-2">
              <AlertDescription>{saveView.error.message}</AlertDescription>
            </Alert>
          )}
        </CollapsibleContent>
      </Collapsible>
      {hours > 0 && total != null && (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>
              Цель за {days} дней · {duration(total)} из {hours} ч
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress
              value={Math.min(100, (100 * total) / (hours * 3600))}
            />
            <p className="text-sm">{Math.round(total / 36 / hours)}%</p>
          </CardContent>
        </Card>
      )}
    </>
  );
}
