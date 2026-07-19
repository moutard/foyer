import { useBrand } from '../../theme/useBrand';
import { useChartPalette } from '../../theme/chartColors';

interface LogoProps {
  size?: number;
  showText?: boolean;
  textColor?: string;
}

/** Foyer: three warm stacked stones. */
function FoyerMark({ size }: { size: number }) {
  const { primary, accent, dark } = useChartPalette();
  // Cream stone — slightly brighter on dark so it stays visible on charcoal.
  const stoneCream = dark ? '#eddcc4' : '#e6d9c5';

  return (
    <svg width={size} height={size} viewBox="0 0 525 641" fill="none" aria-hidden>
      <path
        d="M324.381 260.609C309.381 296.109 297.881 341.109 297.881 399.609C324.381 418.609 337.932 421.002 350.381 445.109C381.881 506.109 381.402 536.882 381.881 564.609C382.36 592.336 373.381 635.109 373.381 635.109C373.381 635.109 444.742 640.842 485.381 624.109C502.381 617.109 524.381 600.109 524.381 559.609C524.381 527.609 513.381 470.109 508.381 407.609C503.668 348.694 492.381 298.109 472.381 260.609C454.543 227.163 434.779 198.855 396.881 199.609C359.887 200.345 338.782 226.525 324.381 260.609Z"
        fill={stoneCream}
      />
      <path
        d="M242.882 396.608C125.881 403.609 98.8815 545 98.8815 582.609C98.8815 603.571 102.919 630.109 123.881 630.109C133.881 630.109 242.882 647.109 317.381 638.109C335.169 635.96 348.859 635.83 360.381 622.109C372.687 607.454 368.381 572.609 368.381 572.609C368.381 557.609 360.381 396.608 242.882 396.608Z"
        fill={accent}
      />
      <path
        d="M223.881 0.108674C303.297 3.77393 280.881 129.109 297.881 230.609C229.881 281.109 223.881 382.609 223.881 382.609C223.881 382.609 195.685 389.935 179.381 398.609C120.881 429.732 108.731 472.016 93.8813 527.609C79.0321 583.201 84.8813 607.109 93.8813 627.109C69.8812 627.109 18.3717 612.406 2.38131 580.609C-11 554 51.5 251 51.5 251C51.5 251 93.8813 -5.89121 223.881 0.108674Z"
        fill={primary}
      />
    </svg>
  );
}

export function LogoMark({ size = 28 }: { size?: number }) {
  return <FoyerMark size={size} />;
}

export function Logo({ size = 28, showText = true, textColor }: LogoProps) {
  const brand = useBrand();
  const color = textColor ?? brand.wordmark;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <LogoMark size={size} />
      {showText && (
        <span
          style={{
            fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif",
            fontSize: size * 0.95,
            fontWeight: 600,
            letterSpacing: '0.005em',
            color,
            lineHeight: 1,
          }}
        >
          {brand.name}
        </span>
      )}
    </div>
  );
}
