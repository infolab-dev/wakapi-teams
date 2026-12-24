import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

export function Button({
  tone = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "primary" | "light" | "danger";
}) {
  const tones = {
    primary: "bg-brand text-white",
    light: "bg-soft text-[#394560]",
    danger: "bg-transparent text-danger",
  };
  return (
    <button
      className={`cursor-pointer rounded-[9px] border-0 px-[15px] py-2.5 font-[550] hover:brightness-95 disabled:opacity-60 max-[600px]:px-[11px] max-[600px]:py-[9px] ${tones[tone]} ${className}`}
      {...props}
    />
  );
}

export function Input({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={`min-w-[120px] flex-1 rounded-[9px] border border-[#d9deea] bg-white px-[15px] py-2.5 text-ink ${className}`}
      {...props}
    />
  );
}

export function Select({
  className = "",
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`min-w-0 rounded-[9px] border border-[#d9deea] bg-white px-[15px] py-2.5 text-ink ${className}`}
      {...props}
    />
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`my-5 rounded-[17px] border border-line bg-white p-6 max-[600px]:p-[18px] ${className}`}
    >
      {children}
    </section>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-danger">
      {children}
    </p>
  );
}
