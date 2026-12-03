import React from 'react';
import { BiblicalCharacterSvg } from '../game/themeAssets';
import { GamePack, GameState, Tile } from '../game/types';

interface BoardProps {
  pack: GamePack;
  state: GameState;
  compact?: boolean;
}

const TILE_BADGE: Record<Tile['type'], { icon: string; bg: string }> = {
  start: { icon: '🏠', bg: 'bg-emerald-800/80' },
  points: { icon: '⭐', bg: 'bg-slate-800/80' },
  chance: { icon: '🎴', bg: 'bg-amber-700/85' },
  challenge: { icon: '🎭', bg: 'bg-rose-800/85' },
  room_event: { icon: '🎺', bg: 'bg-indigo-800/85' },
  rest: { icon: '⛺', bg: 'bg-teal-800/80' },
  finish: { icon: '🌟', bg: 'bg-yellow-600/90' },
};

export const Board: React.FC<BoardProps> = ({ pack, state, compact = false }) => {
  const cols = pack.board.length <= 24 ? 6 : 8;
  const rows: Tile[][] = [];
  for (let i = 0; i < pack.board.length; i += cols) {
    const chunk = pack.board.slice(i, i + cols);
    const rowIdx = Math.floor(i / cols);
    // Serpentine (rắn): hàng lẻ đảo ngược từ phải sang trái
    rows.push(rowIdx % 2 === 1 ? [...chunk].reverse() : chunk);
  }

  const activeTeam = state.teams[state.activeTeamIndex];

  return (
    <div className="game-card p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-pixel text-[var(--accent)] uppercase">
          Bản đồ hành trình ({pack.board.length} ô)
        </span>
        <div className="flex flex-wrap gap-2 text-[11px] text-[var(--text-muted)]">
          <span>⭐ Điểm</span>
          <span>🎴 {pack.labels.chance}</span>
          <span>🎭 {pack.labels.challenge}</span>
          <span>🎺 {pack.labels.roomEvent}</span>
          <span>⛺ Nghỉ chân</span>
          <span>🌟 Đích</span>
        </div>
      </div>

      <div className="space-y-1.5">
        {rows.map((row, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-1.5"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {row.map((tile) => {
              const badge = TILE_BADGE[tile.type];
              const teamsHere = state.teams.filter((t) => t.position === tile.index);
              const isFinish = tile.type === 'finish';
              const isPreFinish = tile.index === pack.board.length - 2;

              return (
                <div
                  key={tile.index}
                  className={`board-tile relative flex flex-col justify-between p-1.5 ${badge.bg} ${
                    compact ? 'min-h-[56px]' : 'min-h-[72px]'
                  } ${isFinish ? 'ring-2 ring-[var(--accent)]' : ''}`}
                  style={{ borderTopColor: tile.regionColor, borderTopWidth: 4 }}
                  title={`${tile.index + 1}. ${tile.name} (${tile.region})`}
                >
                  <div className="flex items-start justify-between gap-1 text-[10px] leading-none">
                    <span className="font-pixel font-bold text-white/85">{tile.index + 1}</span>
                    <span>
                      {badge.icon}
                      {tile.type === 'points' && tile.value ? `+${tile.value}` : ''}
                    </span>
                  </div>

                  {!compact && (
                    <div className="my-0.5 line-clamp-1 text-[10px] font-semibold text-white/90">
                      {isPreFinish ? '⚔️ Trước đích' : tile.name}
                    </div>
                  )}

                  <div className="flex min-h-[24px] flex-wrap items-center gap-0.5">
                    {teamsHere.map((team) => {
                      const isTurn = activeTeam?.id === team.id && state.phase !== 'LOBBY';
                      return (
                        <div
                          key={team.id}
                          className={`relative transition-transform ${
                            isTurn ? 'scale-110 ring-2 ring-white' : ''
                          }`}
                          title={`${team.name} (${team.stars} ⭐)`}
                        >
                          <BiblicalCharacterSvg
                            tokenKey={team.tokenKey}
                            styleVariant={pack.theme.styleVariant}
                            accentColor={team.color}
                            size={compact ? 22 : 26}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
