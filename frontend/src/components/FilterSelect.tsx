import type { ReactNode } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const empty = "__all__";

export function FilterSelect({
  label,
  value,
  onValueChange,
  placeholder,
  children,
  className,
  disabled,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Select
      value={value || empty}
      onValueChange={(next) => onValueChange(next === empty ? "" : next)}
      disabled={disabled}
    >
      <SelectTrigger aria-label={label} className={className}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  );
}

export function FilterOption({
  value,
  children,
}: {
  value: string;
  children: ReactNode;
}) {
  return <SelectItem value={value || empty}>{children}</SelectItem>;
}
