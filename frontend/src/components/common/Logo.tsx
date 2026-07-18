import { BRAND_PRIMARY, BRAND_ACCENT, BRAND_DEEP } from '../../theme/chartColors';

interface LogoProps {
  size?: number;
  showText?: boolean;
  /** wordmark colour */
  textColor?: string;
}

/** The Foyer mark: a warm house silhouette with a glowing hearth doorway. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      {/* house body + peaked roof, rounded */}
      <path
        d="M24 5.5 41.5 20.5a2.5 2.5 0 0 1 .9 1.9V39a3 3 0 0 1-3 3H8.6a3 3 0 0 1-3-3V22.4a2.5 2.5 0 0 1 .9-1.9L24 5.5Z"
        fill={BRAND_PRIMARY}
      />
      {/* glowing hearth doorway */}
      <path d="M24 24.5a6.5 6.5 0 0 1 6.5 6.5V42h-13V31a6.5 6.5 0 0 1 6.5-6.5Z" fill={BRAND_ACCENT} />
    </svg>
  );
}

export function Logo({ size = 28, showText = true, textColor = BRAND_DEEP }: LogoProps) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <LogoMark size={size} />
      {showText && (
        <span
          style={{
            fontSize: size * 0.72,
            fontWeight: 600,
            letterSpacing: '0.01em',
            color: textColor,
            lineHeight: 1,
          }}
        >
          Foyer
        </span>
      )}
    </div>
  );
}
