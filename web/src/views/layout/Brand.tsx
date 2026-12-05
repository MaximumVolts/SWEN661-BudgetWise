/** Pace's mark: a lime line heading up, on dark olive (the same drawing as the app icon). */
export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden focusable="false" className="logo">
      <rect width="512" height="512" rx="112" fill="#22260A" />
      <g transform="translate(256 256) scale(0.82) translate(-256 -256)">
        <path d="M88 360 L200 248 L280 316 L412 178" fill="none" stroke="#E8F26B" strokeWidth="52" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="412" cy="178" r="44" fill="#E8F26B" />
      </g>
    </svg>
  );
}

/** The logo and name; a button home when [onClick] is given. */
export function Brand({ compact, onClick }: { compact?: boolean; onClick?: () => void }) {
  const content = (
    <>
      <Logo />
      {!compact && <span className="brand__name">Pace</span>}
    </>
  );
  return onClick ? (
    <button type="button" className="brand" onClick={onClick} aria-label="Pace, go to Home">
      {content}
    </button>
  ) : (
    <span className="brand">{content}</span>
  );
}
