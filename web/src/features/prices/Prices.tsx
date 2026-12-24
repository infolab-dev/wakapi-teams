import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { Activity, Price } from "../../api/types";
import { Alert, Button, Card, Input, Select } from "../../components/ui";
import { usePriceMutation } from "../../api/queries";
import { estimate } from "../../lib/estimate";
import { priceSchema } from "../../forms/schemas";

export function Prices({
  rows,
  prices,
  team,
}: {
  rows: Activity[];
  prices: Price[];
  team: number;
}) {
  const savePrice = usePriceMutation(team);
  const models = [...new Set(rows.map((row) => row.Model).filter(Boolean))];
  const form = useForm({
    resolver: zodResolver(priceSchema),
    defaultValues: {
      model: models[0] || "",
      effective: "",
      input: 0,
      output: 0,
      cached: 0,
    },
  });
  const { cost, priced, events } = estimate(rows, prices);

  async function apply(payload: Record<string, unknown>) {
    try {
      await savePrice.mutateAsync(payload);
    } catch {
      // The mutation error is shown below.
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-[20px] tracking-[-0.04em]">Оценка расходов на ИИ</h2>
        <b>{priced ? "$" + cost.toFixed(4) : "Нет подходящих тарифов"}</b>
      </div>
      <p className="mb-0.5 text-[13px]">
        С тарифом · {priced} из {events} событий с токенами. Кэш вычитается из
        входных токенов. Расчёт по указанным ценам может отличаться от счёта
        провайдера.
      </p>
      <details className="mt-3">
        <summary className="cursor-pointer font-semibold text-brand">
          Цены в USD за миллион токенов
        </summary>
        {prices.map((price) => (
          <div
            className="flex flex-wrap items-center gap-3 border-t border-[#edf0f6] py-3.5"
            key={price.model + price.effective}
          >
            <span className="mr-auto text-muted">
              {price.model} с {price.effective} · вход {price.input} / выход{" "}
              {price.output} / кэш {price.cached}
            </span>
            <Button
              tone="danger"
              disabled={savePrice.isPending}
              onClick={() =>
                confirm("Удалить тариф?") && apply({ ...price, remove: true })
              }
            >
              Удалить
            </Button>
          </div>
        ))}
        {models.length > 0 && (
          <form
            className="my-3 flex flex-wrap items-center gap-3"
            onSubmit={form.handleSubmit((values) => apply(values))}
          >
            <Select aria-label="Модель" {...form.register("model")}>
              {models.map((model) => (
                <option key={model}>{model}</option>
              ))}
            </Select>
            <label>
              Действует с
              <Input type="date" {...form.register("effective")} />
            </label>
            {(
              [
                ["input", "Вход"],
                ["output", "Выход"],
                ["cached", "Кэш"],
              ] as const
            ).map(([name, placeholder]) => (
              <Input
                key={name}
                type="number"
                min={0}
                step="any"
                max={1000000}
                placeholder={placeholder}
                {...form.register(name)}
              />
            ))}
            <Button disabled={savePrice.isPending}>Сохранить тариф</Button>
          </form>
        )}
        {savePrice.error && <Alert>{savePrice.error.message}</Alert>}
      </details>
    </Card>
  );
}
