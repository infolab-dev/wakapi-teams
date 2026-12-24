import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { SavedReport } from "../../api/types";
import { Alert, Button, Card, Input } from "../../components/ui";
import { useSavedReportMutation } from "../../api/queries";
import { duration } from "../../lib/format";
import { savedReportSchema } from "../../forms/schemas";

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
      <details className="mb-3.5 border-b border-[#e3e6f1] py-3.5">
        <summary className="cursor-pointer font-semibold text-brand">
          Мои отчёты и цели · {views.length}
        </summary>
        <nav className="my-3 flex flex-wrap gap-3">
          {views.map((view) => (
            <Button
              tone="light"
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
          className="my-3 flex flex-wrap items-center gap-3"
          onSubmit={form.handleSubmit(() => save(false))}
        >
          <Input
            aria-label="Название отчёта"
            maxLength={40}
            placeholder="Название отчёта"
            {...form.register("name")}
          />
          <label>
            Цель, ч{" "}
            <Input
              type="number"
              min={0}
              max={100000}
              className="ml-2 w-28 flex-none"
              {...form.register("hours")}
            />
          </label>
          <Button disabled={!name.trim() || saveView.isPending}>
            Сохранить фильтры
          </Button>
          {views.some((item) => item.name === name) && (
            <Button
              tone="danger"
              type="button"
              disabled={saveView.isPending}
              onClick={() => save(true)}
            >
              Удалить отчёт
            </Button>
          )}
        </form>
        <small className="text-muted">
          Личная подборка по текущим фильтрам. Ноль отключает цель. Повторное
          сохранение по имени обновляет отчёт.
        </small>
        {saveView.error && <Alert>{saveView.error.message}</Alert>}
      </details>
      {hours > 0 && total != null && (
        <Card>
          <b>
            Цель за {days} дней · {duration(total)} из {hours} ч
          </b>
          <progress value={total} max={hours * 3600} />
          {Math.round(total / 36 / hours)}%
        </Card>
      )}
    </>
  );
}
