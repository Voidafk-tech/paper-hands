export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <rect x="1" y="1" width="24" height="24" rx="7" fill="var(--text)" />
        <path d="M7 17.5 L11 12.5 L14 15 L19 8.5" stroke="var(--bg)" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className="font-serif text-[22px] tracking-tight">Paper Hands</span>
    </span>
  );
}
