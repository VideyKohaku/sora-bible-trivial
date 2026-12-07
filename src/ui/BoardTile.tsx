import { TeamNumber, TileType } from '../game/types';
import { cx, Glyph, IconName } from './Icon';
import { TEAM_CLASS, TeamRef, TeamToken } from './Team';

export type TileKind = TileType | 'normal';

export const TILE_ICON: Record<TileKind, IconName | null> = {
  start: 'flag', finish: 'star', chance: 'gift', challenge: 'alert', point: 'star', room: 'users', gate: 'question', rest: 'check', normal: null,
};
export const TILE_NAME: Record<TileKind, string> = {
  start: 'Xuất phát', finish: 'Đích', chance: 'Cơ hội', challenge: 'Thử thách', point: 'Ô điểm', room: 'Cả phòng', gate: 'Cổng đích', rest: 'Nghỉ chân', normal: 'Ô thường',
};
export const TILE_KIND_CLASS: Record<TileKind, string> = {
  normal: 'tile-kind-normal', point: 'tile-kind-point', rest: 'tile-kind-rest', room: 'tile-kind-room', chance: 'tile-kind-chance',
  challenge: 'tile-kind-challenge', start: 'tile-kind-start', gate: 'tile-kind-gate', finish: 'tile-kind-finish',
};

export interface BoardTileProps {
  index: number;
  kind?: TileKind;
  teams?: TeamRef[];
  activeTeam?: TeamNumber;
  highlight?: boolean;
  label?: string;
  labelPosition?: 'top' | 'bottom';
  /** edge: avatar + name hang across the bottom edge (36 tiles). inside: avatars inside the tile (48–60). */
  pawns?: 'edge' | 'inside';
  icon?: IconName;
  iconSrc?: string;
}

function Pawn({ teamRef, compact }: { teamRef: TeamRef; compact: boolean }) {
  return (
    <span title={teamRef.name} className={cx('-ml-1.5 inline-flex flex-none flex-col items-center first:ml-0', TEAM_CLASS[teamRef.team], !compact && 'relative z-1')}>
      <TeamToken team={teamRef.team} avatar={teamRef.avatar} glyph={teamRef.glyph} name={teamRef.name} size={32} />
      {compact ? null : (
        <span className="mt-0.5 max-w-20 truncate bg-(--team) px-1 text-[12px] leading-4 font-bold text-(--on-team) shadow-[0_0_0_2px_#141a26]">
          {teamRef.name ?? `Đội ${teamRef.team}`}
        </span>
      )}
    </span>
  );
}

export function BoardTile({ index, kind = 'normal', teams = [], activeTeam, highlight, label, labelPosition = 'top', pawns = 'edge', icon, iconSrc }: BoardTileProps) {
  const inside = pawns === 'inside';
  const has = teams.length > 0;
  const finish = kind === 'finish';
  const iconName = icon ?? TILE_ICON[kind];
  const names = teams.map((teamRef) => teamRef.name ?? `Đội ${teamRef.team}`).join(', ');
  const labelTop =
    labelPosition === 'bottom'
      ? has && !inside ? 'top-[calc(100%+44px)]' : finish ? 'top-[calc(100%+16px)]' : 'top-[calc(100%+10px)]'
      : finish ? '-top-[34px]' : '-top-[26px]';

  return (
    <div
      title={`${label ?? TILE_NAME[kind]} · ô ${index}${names ? ' · ' + names : ''}`}
      className={cx(
        'relative m-[2px_2px_6px] inline-grid h-18 w-18 place-items-center bg-(--tile) text-(--tile-ink)',
        TILE_KIND_CLASS[kind],
        highlight ? 'tile-frame-active' : finish ? 'tile-frame-finish' : 'tile-frame',
      )}
    >
      <span className={cx('absolute top-0 left-0 px-1 pt-px pb-0.5 text-[12px] leading-[14px] font-bold tabular-nums', finish ? 'bg-(--tile-finish-ring) text-pixel-ink' : 'bg-pixel-ink text-parchment')}>
        {index}
      </span>
      {label ? (
        <span className={cx('absolute left-1/2 z-2 -translate-x-1/2 bg-pixel-ink px-2 text-[13px] leading-[22px] font-bold whitespace-nowrap text-parchment shadow-[0_0_0_2px_var(--parchment)]', labelTop)}>
          {label}
        </span>
      ) : null}
      {iconSrc || iconName ? (
        <Glyph src={iconSrc} name={iconName ?? 'star'} size={32} className={cx('text-(--tile-icon)', inside && has && '-translate-y-[13px] scale-75')} />
      ) : null}
      {has && inside ? (
        <span className="absolute right-1 bottom-[5px] left-1 flex justify-center">
          {teams.slice(0, teams.length > 3 ? 2 : 3).map((teamRef) => (
            <TeamToken key={teamRef.team} team={teamRef.team} avatar={teamRef.avatar} glyph={teamRef.glyph} name={teamRef.name} size={24} className="-ml-1.5 first:ml-0" />
          ))}
          {teams.length > 3 ? <span className="ml-1 self-center text-[12px] leading-4 font-bold">+{teams.length - 2}</span> : null}
        </span>
      ) : null}
      {has && !inside ? (
        <span className="absolute top-[calc(100%-16px)] left-1/2 z-2 flex -translate-x-1/2 items-start">
          {teams.map((teamRef) => (
            <Pawn key={teamRef.team} teamRef={teamRef} compact={teams.length > 1 && teamRef.team !== activeTeam} />
          ))}
        </span>
      ) : null}
    </div>
  );
}
