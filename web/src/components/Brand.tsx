export function Brand() {
  return (
    <strong className="inline-flex items-center gap-1.5 text-[19px] tracking-[-0.6px] max-[600px]:text-[16px]">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#614de4" />
        <path
          d="M6 12l5 11 5-15 5 15 5-11"
          stroke="white"
          strokeWidth="3"
          fill="none"
          strokeLinejoin="round"
        />
      </svg>
      Wakapi <span className="text-brand">Teams</span>
    </strong>
  );
}
