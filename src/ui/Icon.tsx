// 12×12 pixel glyphs (design system Iconography). Paths drawn with currentColor so they follow text colour.
export type IconName = 'star' | 'question' | 'flag' | 'phone' | 'upload' | 'users' | 'clock' | 'gift' | 'alert' | 'check' | 'cross';

const ICONS: Record<IconName, string> = {
  star: 'M5 0h2v1h-2zM5 1h2v1h-2zM4 2h4v1h-4zM4 3h4v1h-4zM0 4h12v1h-12zM1 5h10v1h-10zM2 6h8v1h-8zM3 7h6v1h-6zM3 8h6v1h-6zM2 9h3v1h-3zM7 9h3v1h-3zM2 10h2v1h-2zM8 10h2v1h-2zM1 11h2v1h-2zM9 11h2v1h-2z',
  question: 'M3 0h6v1h-6zM2 1h2v1h-2zM8 1h2v1h-2zM2 2h2v1h-2zM8 2h2v1h-2zM8 3h2v1h-2zM7 4h2v1h-2zM6 5h2v1h-2zM5 6h2v1h-2zM5 7h2v1h-2zM5 9h2v1h-2zM5 10h2v1h-2z',
  flag: 'M1 0h2v1h-2zM1 1h8v1h-8zM1 2h9v1h-9zM1 3h10v1h-10zM1 4h9v1h-9zM1 5h8v1h-8zM1 6h2v1h-2zM1 7h2v1h-2zM1 8h2v1h-2zM1 9h2v1h-2zM1 10h2v1h-2zM0 11h4v1h-4z',
  phone: 'M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM2 2h1v1h-1zM4 2h4v1h-4zM9 2h1v1h-1zM2 3h1v1h-1zM4 3h1v1h-1zM7 3h1v1h-1zM9 3h1v1h-1zM2 4h1v1h-1zM4 4h1v1h-1zM7 4h1v1h-1zM9 4h1v1h-1zM2 5h1v1h-1zM4 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM4 7h4v1h-4zM9 7h1v1h-1zM2 8h1v1h-1zM9 8h1v1h-1zM2 9h1v1h-1zM5 9h2v1h-2zM9 9h1v1h-1zM2 10h1v1h-1zM9 10h1v1h-1zM3 11h6v1h-6z',
  upload: 'M5 0h2v1h-2zM4 1h4v1h-4zM3 2h6v1h-6zM2 3h2v1h-2zM5 3h2v1h-2zM8 3h2v1h-2zM5 4h2v1h-2zM5 5h2v1h-2zM5 6h2v1h-2zM5 7h2v1h-2zM1 9h2v1h-2zM9 9h2v1h-2zM1 10h2v1h-2zM9 10h2v1h-2zM1 11h10v1h-10z',
  users: 'M3 0h2v1h-2zM2 1h4v1h-4zM8 1h2v1h-2zM2 2h4v1h-4zM7 2h4v1h-4zM3 3h2v1h-2zM7 3h4v1h-4zM8 4h2v1h-2zM1 5h6v1h-6zM0 6h8v1h-8zM9 6h2v1h-2zM0 7h8v1h-8zM9 7h3v1h-3zM0 8h8v1h-8zM9 8h3v1h-3zM8 9h4v1h-4z',
  clock: 'M3 0h6v1h-6zM2 1h1v1h-1zM9 1h1v1h-1zM1 2h1v1h-1zM5 2h2v1h-2zM10 2h1v1h-1zM0 3h1v1h-1zM5 3h2v1h-2zM11 3h1v1h-1zM0 4h1v1h-1zM5 4h2v1h-2zM11 4h1v1h-1zM0 5h1v1h-1zM5 5h4v1h-4zM11 5h1v1h-1zM0 6h1v1h-1zM5 6h4v1h-4zM11 6h1v1h-1zM0 7h1v1h-1zM11 7h1v1h-1zM0 8h1v1h-1zM11 8h1v1h-1zM1 9h1v1h-1zM10 9h1v1h-1zM2 10h1v1h-1zM9 10h1v1h-1zM3 11h6v1h-6z',
  gift: 'M3 0h2v1h-2zM7 0h2v1h-2zM2 1h1v1h-1zM5 1h2v1h-2zM9 1h1v1h-1zM2 2h1v1h-1zM5 2h2v1h-2zM9 2h1v1h-1zM0 3h12v1h-12zM0 4h1v1h-1zM5 4h2v1h-2zM11 4h1v1h-1zM0 5h12v1h-12zM1 6h1v1h-1zM5 6h2v1h-2zM10 6h1v1h-1zM1 7h1v1h-1zM5 7h2v1h-2zM10 7h1v1h-1zM1 8h1v1h-1zM5 8h2v1h-2zM10 8h1v1h-1zM1 9h1v1h-1zM5 9h2v1h-2zM10 9h1v1h-1zM1 10h1v1h-1zM5 10h2v1h-2zM10 10h1v1h-1zM1 11h10v1h-10z',
  alert: 'M5 0h2v1h-2zM4 1h4v1h-4zM4 2h1v1h-1zM7 2h1v1h-1zM3 3h2v1h-2zM7 3h2v1h-2zM3 4h1v1h-1zM5 4h2v1h-2zM8 4h1v1h-1zM2 5h2v1h-2zM5 5h2v1h-2zM8 5h2v1h-2zM2 6h1v1h-1zM5 6h2v1h-2zM9 6h1v1h-1zM1 7h2v1h-2zM5 7h2v1h-2zM9 7h2v1h-2zM1 8h1v1h-1zM10 8h1v1h-1zM0 9h2v1h-2zM5 9h2v1h-2zM10 9h2v1h-2zM0 10h1v1h-1zM11 10h1v1h-1zM0 11h12v1h-12z',
  check: 'M10 1h2v1h-2zM9 2h2v1h-2zM8 3h2v1h-2zM7 4h2v1h-2zM0 5h2v1h-2zM6 5h2v1h-2zM1 6h2v1h-2zM5 6h2v1h-2zM2 7h4v1h-4zM3 8h2v1h-2z',
  cross: 'M1 1h2v1h-2zM9 1h2v1h-2zM2 2h2v1h-2zM8 2h2v1h-2zM3 3h2v1h-2zM7 3h2v1h-2zM4 4h4v1h-4zM5 5h2v1h-2zM4 6h4v1h-4zM3 7h2v1h-2zM7 7h2v1h-2zM2 8h2v1h-2zM8 8h2v1h-2zM1 9h2v1h-2zM9 9h2v1h-2z',
};

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export interface IconProps {
  name: IconName;
  /** Show at 12, 24 or 48 so pixels stay square. */
  size?: number;
  title?: string;
  className?: string;
}

export function Icon({ name, size = 24, title, className }: IconProps) {
  return (
    <svg
      className={cx('inline-block flex-none pixelated', className)}
      viewBox="0 0 12 12"
      width={size}
      height={size}
      shapeRendering="crispEdges"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title ? <title>{title}</title> : null}
      <path d={ICONS[name]} fill="currentColor" />
    </svg>
  );
}

/** A theme pack may swap a glyph: `src` (pixel image URL) wins over the built-in `name`. */
export function Glyph({ src, name, size, className }: { src?: string; name: IconName; size: number; className?: string }) {
  if (src) {
    return <img src={src} width={size} height={size} alt="" draggable={false} className={cx('inline-block flex-none object-contain pixelated', className)} />;
  }
  return <Icon name={name} size={size} className={className} />;
}
