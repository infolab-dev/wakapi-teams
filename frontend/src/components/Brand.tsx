export function Brand() {
  return (
    <strong className="inline-flex items-center gap-2 text-lg tracking-tight">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" className="fill-primary" />
        <path
          d="M6 12l5 11 5-15 5 15 5-11"
          className="stroke-primary-foreground"
          strokeWidth="3"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      Wakapi <span className="text-muted-foreground">Teams</span>
    </strong>
  );
}
