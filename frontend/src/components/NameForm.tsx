import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { nameSchema, type NameValues } from "../forms/schemas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function NameForm({
  label,
  button,
  secret = false,
  disabled,
  onSubmit,
}: {
  label: string;
  button: string;
  secret?: boolean;
  disabled?: boolean;
  onSubmit: (value: string) => Promise<void> | void;
}) {
  const form = useForm<NameValues>({
    resolver: zodResolver(nameSchema),
    defaultValues: { value: "" },
  });
  return (
    <form
      className="flex flex-wrap items-center gap-2 max-[600px]:w-full"
      onSubmit={form.handleSubmit(async ({ value }) => {
        await onSubmit(value);
        form.reset();
      })}
    >
      <Input
        aria-label={label}
        type={secret ? "password" : "text"}
        autoComplete="off"
        placeholder={label}
        maxLength={secret ? 512 : 64}
        className="min-w-[160px] flex-1"
        {...form.register("value")}
      />
      <Button disabled={disabled || form.formState.isSubmitting}>{button}</Button>
    </form>
  );
}
