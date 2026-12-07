import { TILE_ICON, TILE_KIND_CLASS, TileKind } from './BoardTile';
import { cx, Glyph, Icon } from './Icon';

type LegendKind = Exclude<TileKind, 'normal'>;

const LEGEND: Array<[LegendKind, string, string]> = [
  ['start', 'Xuất phát', 'Điểm bắt đầu'],
  ['point', 'Ô điểm', '+1 đến +3 ngôi sao'],
  ['chance', 'Cơ hội', 'Rút một thẻ Cơ hội'],
  ['challenge', 'Thử thách', 'Cả đoàn làm, host chấm'],
  ['room', 'Cả phòng', 'Mọi đoàn cùng tham gia'],
  ['rest', 'Nghỉ chân', '+1 ngôi sao, không rủi ro'],
  ['gate', 'Cổng đích', 'Thi Câu chung kết'],
  ['finish', 'Đích', 'Đúng câu chung kết là thắng'],
];

export interface TileLegendProps {
  open?: boolean;
  /** full: name + meaning. compact: names only, 2 columns. */
  variant?: 'full' | 'compact';
  kinds?: LegendKind[];
  title?: string;
  finishIconSrc?: string;
  className?: string;
}

/** What each tile means; a native <details> so it costs one line when collapsed. */
export function TileLegend({ open, variant = 'full', kinds, title = 'Chú thích ô', finishIconSrc, className }: TileLegendProps) {
  const full = variant !== 'compact';
  const rows = LEGEND.filter(([kind]) => !kinds || kinds.includes(kind));
  return (
    <details open={open || undefined} className={cx('group frame m-[2px_2px_6px] bg-paper-200 text-ink', className)}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-label font-bold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-sky [&::-webkit-details-marker]:hidden">
        <Icon name="question" size={16} />
        <span>{title}</span>
        <span className="ml-auto text-[18px] leading-none font-bold text-ink-muted group-open:hidden">+</span>
        <span className="ml-auto hidden text-[18px] leading-none font-bold text-ink-muted group-open:inline">−</span>
      </summary>
      <ul className={cx('m-0 grid list-none gap-x-3 gap-y-2 px-3 pt-1 pb-3', !full && 'grid-cols-2')}>
        {rows.map(([kind, name, meaning]) => (
          <li key={kind} className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden
              className={cx(
                'relative m-0.5 inline-grid h-7 w-7 flex-none place-items-center bg-(--tile) text-(--tile-icon)',
                TILE_KIND_CLASS[kind],
                kind === 'finish' ? 'tile-frame-mini-finish' : 'tile-frame-mini',
              )}
            >
              <Glyph src={kind === 'finish' ? finishIconSrc : undefined} name={TILE_ICON[kind] ?? 'star'} size={16} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[14px] leading-[18px] font-semibold">{name}</span>
              {full ? <span className="text-[13px] leading-[18px] font-medium text-ink-muted">{meaning}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
