/** Brand mark: a gold halo ring floating over an indigo orb. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <radialGradient id="halo-orb" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#A99FFF" />
          <stop offset="1" stopColor="#4834C9" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="40" r="15" fill="url(#halo-orb)" />
      <ellipse cx="32" cy="17" rx="19" ry="6.5" fill="none" stroke="#F2C14E" strokeWidth="4.5" />
    </svg>
  );
}

/** Large animated ring used in the hero and the empty chat. */
export function HaloRing({ className = "", spinning = false }: { className?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 400 160" className={className} aria-hidden>
      <defs>
        <linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#F8D888" />
          <stop offset=".5" stopColor="#F2C14E" />
          <stop offset="1" stopColor="#E2A82B" />
        </linearGradient>
        <filter id="ring-glow" x="-30%" y="-80%" width="160%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g className={spinning ? "origin-center animate-spinslow" : "origin-center animate-tilt"} style={{ transformBox: "fill-box" }}>
        <ellipse cx="200" cy="80" rx="170" ry="48" fill="none" stroke="#F2C14E" strokeOpacity=".55" strokeWidth="16" filter="url(#ring-glow)" />
        <ellipse cx="200" cy="80" rx="170" ry="48" fill="none" stroke="url(#ring-g)" strokeWidth="9" />
      </g>
    </svg>
  );
}

/** Small spinning ring: the "Halo is working" indicator. */
export function RingSpinner({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-label="Working" className="animate-spinslow">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path d="M12 3a9 9 0 0 1 9 9" fill="none" stroke="#F2C14E" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
