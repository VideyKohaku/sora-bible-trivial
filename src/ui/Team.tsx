import { TeamNumber } from '../game/types';
import { cx } from './Icon';

export interface TeamRef {
  team: TeamNumber;
  name?: string;
  avatar?: string;
  glyph?: string;
}

export const TEAM_CLASS: Record<TeamNumber, string> = { 1: 'team-1', 2: 'team-2', 3: 'team-3', 4: 'team-4', 5: 'team-5', 6: 'team-6' };

/** Team colour behind the team's pixel avatar, or its glyph until it has one. */
export function TeamToken({ team, name, avatar, glyph, size = 32, className }: TeamRef & { size?: number; className?: string }) {
  return (
    <span
      title={name}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.6) }}
      className={cx(
        'relative inline-grid flex-none place-items-center overflow-hidden bg-(--team) leading-none font-bold text-(--on-team) shadow-[0_0_0_2px_#141a26]',
        TEAM_CLASS[team],
        className,
      )}
    >
      {avatar ? <img src={avatar} alt={name ?? ''} width={size} height={size} draggable={false} className="block h-full w-full pixelated" /> : glyph ?? String(team)}
    </span>
  );
}

export interface TeamChipProps {
  team: TeamNumber;
  name: string;
  avatar?: string;
  glyph?: string;
  motto?: string;
  score?: number;
  active?: boolean;
}

export function TeamChip({ team, name, avatar, glyph, motto, score, active }: TeamChipProps) {
  return (
    <div
      className={cx(
        'relative m-[2px_2px_6px] inline-flex min-w-[200px] items-center gap-3 bg-paper-200 py-2 pr-3 pl-2',
        active ? 'frame-thick [--frame:var(--sky)]' : 'frame',
      )}
    >
      {active ? <span className="turn-arrow absolute top-1/2 -left-[18px] -mt-1.5 h-3 w-2 bg-sky" aria-label="Đang tới lượt" /> : null}
      <TeamToken team={team} name={name} avatar={avatar} glyph={glyph} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[16px] leading-[22px] font-bold">{name}</span>
        {motto ? <span className="truncate text-caption text-ink-muted">{motto}</span> : null}
      </span>
      {score != null ? <span className="min-w-[2ch] text-right text-[26px] leading-none font-bold tabular-nums">{score}</span> : null}
    </div>
  );
}
