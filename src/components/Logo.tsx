export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <linearGradient id="halo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#a855f7" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="18" rx="20" ry="7" fill="none" stroke="url(#halo-g)" strokeWidth="5" />
      <circle cx="32" cy="40" r="14" fill="url(#halo-g)" />
    </svg>
  );
}
