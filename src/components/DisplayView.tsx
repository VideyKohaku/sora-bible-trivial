import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { computeRankings } from '../game/engine';
import { BIBLICAL_TOKENS, BiblicalCharacterSvg } from '../game/themeAssets';
import { GamePack, GameState } from '../game/types';
import { fetchRoomByCode, subscribeToRoom } from '../lib/api';
import { getPublicBaseUrl } from '../lib/supabase';
import { Background, playChiptune, unlockAudio, useCountdown } from './Background';
import { Board } from './Board';

interface DisplayViewProps {
  roomCode: string;
}

export const DisplayView: React.FC<DisplayViewProps> = ({ roomCode }) => {
  const [pack, setPack] = useState<GamePack | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastSoundKey = useRef<string>('');

  const countdown = useCountdown(state?.phaseDeadline ?? null, state?.paused ?? false, state?.pausedRemainingMs ?? null);

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    let active = true;

    const load = async () => {
      const bundle = await fetchRoomByCode(roomCode);
      if (!active) return;
      if (!bundle) {
        setError(`Không tìm thấy phòng "${roomCode}".`);
        return;
      }
      setPack(bundle.packSnapshot);
      setState(bundle.gameState);

      const joinUrl = `${getPublicBaseUrl()}/#player=${bundle.code}`;
      const qr = await QRCode.toDataURL(joinUrl, { width: 260, margin: 1 });
      if (active) setQrDataUrl(qr);

      cleanup = subscribeToRoom({
        roomId: bundle.id,
        code: bundle.code,
        onState: (next) => {
          setState((prev) => {
            if (prev && next.stateVersion <= prev.stateVersion) return prev;
            return next;
          });
        },
      });
    };

    void load();

    // Screen Wake Lock cho projector
    let wakeLock: { release: () => Promise<void> } | null = null;
    if ('wakeLock' in navigator) {
      void (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } })
        .wakeLock.request('screen')
        .then((wl) => {
          wakeLock = wl;
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      cleanup?.();
      void wakeLock?.release();
    };
  }, [roomCode]);

  // Trigger chiptune SFX on phase changes
  useEffect(() => {
    if (!state || !pack?.theme.soundEnabled || !audioUnlocked) return;
    const key = `${state.stateVersion}-${state.phase}`;
    if (lastSoundKey.current === key) return;
    lastSoundKey.current = key;

    if (state.phase === 'REVEAL' && state.turn) {
      playChiptune(state.turn.isCorrect ? 'correct' : 'wrong', true);
    } else if (state.phase === 'MOVE') {
      playChiptune('roll', true);
    } else if (state.phase === 'GAME_OVER') {
      playChiptune('win', true);
    }
  }, [state, pack, audioUnlocked]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F1B33] p-6 text-white">
        <div className="game-card max-w-md p-6 text-center">
          <p className="text-lg font-bold text-rose-400">{error}</p>
          <a href="#/" className="mt-4 inline-block underline">
            Quay về trang chủ
          </a>
        </div>
      </div>
    );
  }

  if (!pack || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F1B33] text-white">
        Đang tải màn hình chiếu...
      </div>
    );
  }

  const activeTeam = state.teams[state.activeTeamIndex];
  const rankings = computeRankings(state);
  const joinUrl = `${getPublicBaseUrl()}/#player=${state.code}`;

  const currentChance = state.turn?.chanceCardId
    ? pack.chanceCards.find((c) => c.id === state.turn?.chanceCardId)
    : null;
  const currentChallenge = state.turn?.challengeId
    ? pack.challenges.find((c) => c.id === state.turn?.challengeId)
    : null;
  const currentRoomEvent = state.turn?.roomEventId
    ? pack.roomEvents.find((r) => r.id === state.turn?.roomEventId)
    : null;

  return (
    <Background theme={pack.theme}>
      <div className="mx-auto max-w-7xl p-4 sm:p-6">
        {/* Top Banner */}
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-pixel text-xl sm:text-3xl text-[var(--accent)]">{pack.name}</h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Mã phòng: <strong className="font-pixel text-white">{state.code}</strong> · {state.players.length} người chơi
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!audioUnlocked && (
              <button
                onClick={() => {
                  unlockAudio();
                  setAudioUnlocked(true);
                  playChiptune('tick', true);
                }}
                className="game-btn bg-[var(--accent)] px-3 py-1.5 text-xs text-[#0F1B33]"
              >
                🔊 Bật âm thanh
              </button>
            )}
            {state.paused && (
              <span className="game-card-accent px-3 py-1.5 font-pixel text-xs text-amber-300">
                ⏸ TẠM DỪNG
              </span>
            )}
          </div>
        </header>

        {/* LOBBY VIEW */}
        {state.phase === 'LOBBY' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="game-card flex flex-col items-center justify-center p-6 text-center lg:col-span-5">
              <p className="font-pixel text-sm text-[var(--accent)]">QUÉT MÃ QR ĐỂ VÀO PHÒNG</p>
              {qrDataUrl && (
                <img src={qrDataUrl} alt="QR Join" className="my-4 border-4 border-white bg-white p-2" />
              )}
              <div className="font-pixel text-4xl tracking-widest text-white">{state.code}</div>
              <p className="mt-2 break-all text-xs text-[var(--text-muted)]">{joinUrl}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
              {state.teams.map((team) => {
                const members = state.players.filter((p) => p.teamId === team.id);
                const meta = BIBLICAL_TOKENS.find((t) => t.key === team.tokenKey);
                return (
                  <div key={team.id} className="game-card p-4" style={{ borderColor: team.color }}>
                    <div className="flex items-center gap-3">
                      <BiblicalCharacterSvg
                        tokenKey={team.tokenKey}
                        styleVariant={pack.theme.styleVariant}
                        accentColor={team.color}
                        size={48}
                      />
                      <div>
                        <h3 className="font-bold text-lg" style={{ color: team.color }}>
                          {team.name}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)]">{meta?.label}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {members.length === 0 ? (
                        <span className="text-xs italic text-[var(--text-muted)]">Chưa có thành viên...</span>
                      ) : (
                        members.map((m) => (
                          <span key={m.id} className="bg-black/30 px-2 py-0.5 text-xs">
                            {m.name}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* GAME OVER VIEW */}
        {state.phase === 'GAME_OVER' && (
          <div className="game-card-accent mx-auto max-w-3xl p-8 text-center">
            <p className="font-pixel text-sm text-[var(--accent)]">🏆 HÀNH TRÌNH HOÀN TẤT 🏆</p>
            <h2 className="mt-2 font-pixel text-3xl sm:text-4xl text-white">
              {rankings[0]?.name} CHIẾN THẮNG!
            </h2>
            <div className="mt-6 space-y-3 text-left">
              {rankings.map((team, idx) => (
                <div
                  key={team.id}
                  className="game-card flex items-center justify-between p-4"
                  style={{ borderColor: team.color }}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-pixel text-2xl text-[var(--accent)]">#{idx + 1}</span>
                    <BiblicalCharacterSvg
                      tokenKey={team.tokenKey}
                      styleVariant={pack.theme.styleVariant}
                      accentColor={team.color}
                      size={44}
                    />
                    <div>
                      <div className="font-bold text-lg">{team.name}</div>
                      <div className="text-xs text-[var(--text-muted)]">{team.slogan}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-pixel text-lg text-[var(--accent)]">{team.stars} ⭐</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Ô {team.position + 1}/{pack.board.length}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* IN-GAME STAGE + BOARD */}
        {state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && (
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Left: Board + Scoreboard */}
            <div className="space-y-4 lg:col-span-7">
              <Board pack={pack} state={state} />

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {state.teams.map((team, idx) => {
                  const isTurn = idx === state.activeTeamIndex;
                  const cap = state.players.find((p) => p.id === team.captainId);
                  return (
                    <div
                      key={team.id}
                      className={`game-card p-2.5 ${isTurn ? 'ring-2 ring-[var(--accent)]' : 'opacity-85'}`}
                      style={{ borderColor: isTurn ? 'var(--accent)' : team.color }}
                    >
                      <div className="flex items-center gap-2">
                        <BiblicalCharacterSvg
                          tokenKey={team.tokenKey}
                          styleVariant={pack.theme.styleVariant}
                          accentColor={team.color}
                          size={32}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold" style={{ color: team.color }}>
                            {team.name}
                          </div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            Ô {team.position + 1} · <span className="text-[var(--accent)]">{team.stars} ⭐</span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 text-[10px] text-[var(--text-muted)]">
                        {cap && <span>👑 {cap.name}</span>}
                        {team.shield && <span className="bg-sky-800 px-1 text-white">🛡️ Khiên</span>}
                        {team.skipNext && <span className="bg-rose-800 px-1 text-white">⏸ Mất lượt</span>}
                        {team.nextTurnModifiers.forcedDifficulty && (
                          <span className="bg-amber-800 px-1 text-white">🔥 Ép Khó</span>
                        )}
                        {team.nextTurnModifiers.answerTimeOverrideSec && (
                          <span className="bg-amber-800 px-1 text-white">
                            ⏱ {team.nextTurnModifiers.answerTimeOverrideSec}s
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Active Stage */}
            <div className="space-y-4 lg:col-span-5">
              <div className="game-card-accent p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {activeTeam && (
                      <BiblicalCharacterSvg
                        tokenKey={activeTeam.tokenKey}
                        styleVariant={pack.theme.styleVariant}
                        accentColor={activeTeam.color}
                        size={36}
                      />
                    )}
                    <div>
                      <div className="text-xs text-[var(--text-muted)]">Lượt #{state.turn?.turnNumber ?? 1}</div>
                      <div className="font-bold text-base" style={{ color: activeTeam?.color }}>
                        {activeTeam?.name}
                      </div>
                    </div>
                  </div>
                  {countdown !== null && (
                    <div
                      className={`font-pixel px-3 py-1 text-2xl ${
                        countdown <= 5 ? 'bg-rose-700 text-white' : 'bg-black/40 text-[var(--accent)]'
                      }`}
                    >
                      {countdown}s
                    </div>
                  )}
                </div>

                {/* Question Phases */}
                {(state.phase === 'READ' || state.phase === 'ANSWER' || state.phase === 'REVEAL') &&
                  state.turn?.question && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="bg-black/40 px-2 py-0.5 uppercase font-pixel text-[var(--accent)]">
                          {state.turn.isFinal
                            ? '🌟 CÂU CHUNG KẾT'
                            : state.turn.isBonus
                            ? '🎁 CÂU THƯỞNG'
                            : `Độ khó: ${state.turn.question.difficulty.toUpperCase()}`}
                        </span>
                        <span className="bg-black/40 px-2 py-0.5">+{state.turn.question.points} ⭐</span>
                        <span className="bg-black/40 px-2 py-0.5">⏱ {state.turn.answerDurationSec}s</span>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-bold leading-snug text-white">
                        {state.turn.question.prompt}
                      </h2>

                      <div className="grid gap-2.5">
                        {state.turn.question.options.map((opt, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const isSelected = state.turn?.selectedAnswer === idx;
                          const isCorrectOpt =
                            state.phase === 'REVEAL' && state.turn?.correctAnswerIndex === idx;
                          const isWrongSelected =
                            state.phase === 'REVEAL' && isSelected && !isCorrectOpt;

                          return (
                            <div
                              key={idx}
                              className={`game-card flex items-center gap-3 p-3 text-base sm:text-lg ${
                                isCorrectOpt
                                  ? 'ring-2 ring-emerald-400 bg-emerald-900/70'
                                  : isWrongSelected
                                  ? 'ring-2 ring-rose-400 bg-rose-900/70'
                                  : isSelected
                                  ? 'ring-2 ring-[var(--accent)]'
                                  : ''
                              }`}
                            >
                              <span className="font-pixel flex h-8 w-8 shrink-0 items-center justify-center bg-black/40 text-[var(--accent)]">
                                {letter}
                              </span>
                              <span className="font-semibold">{opt}</span>
                            </div>
                          );
                        })}
                      </div>

                      {state.phase === 'READ' && (
                        <div className="bg-black/30 p-2.5 text-center text-sm text-[var(--accent)]">
                          📣 Host đọc câu hỏi — các điện thoại đang tạm khóa để nghe hết câu!
                        </div>
                      )}

                      {state.phase === 'REVEAL' && (
                        <div className="space-y-1 bg-black/40 p-3 text-sm">
                          <div
                            className={`font-pixel text-base ${
                              state.turn.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {state.turn.isCorrect ? '✅ CHÍNH XÁC!' : '❌ CHƯA ĐÚNG / HẾT GIỜ'}
                          </div>
                          {state.turn.source && (
                            <div className="text-xs text-[var(--accent)]">📖 Nguồn: {state.turn.source}</div>
                          )}
                          {state.turn.explanation && (
                            <div className="text-xs text-white/90">{state.turn.explanation}</div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                {/* ROLL / MOVE */}
                {(state.phase === 'ROLL' || state.phase === 'MOVE') && (
                  <div className="py-6 text-center space-y-3">
                    <div className="font-pixel text-6xl text-[var(--accent)]">
                      {state.turn?.diceResult ? `🎲 ${state.turn.diceResult}` : '🎲 ?'}
                    </div>
                    <p className="text-lg font-bold text-white">
                      {state.phase === 'ROLL'
                        ? 'Roller hãy bấm nút Tung xúc xắc trên điện thoại!'
                        : state.turn?.eventMessage}
                    </p>
                  </div>
                )}

                {/* CHANCE CARD */}
                {state.phase === 'CHANCE_CARD' && currentChance && (
                  <div className="space-y-3 py-4 text-center">
                    <div className="font-pixel text-sm text-[var(--accent)]">🎴 THẺ CƠ HỘI</div>
                    <h3 className="text-2xl font-bold text-white">{currentChance.title}</h3>
                    <p className="text-base text-white/90">{currentChance.description}</p>
                  </div>
                )}

                {/* CHALLENGE */}
                {state.phase === 'CHALLENGE' && currentChallenge && (
                  <div className="space-y-3 py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-sm text-[var(--accent)]">
                        🎭 THỬ THÁCH ({currentChallenge.kind})
                      </span>
                      <span className="bg-black/40 px-2 py-0.5 text-xs">
                        Thưởng: {currentChallenge.rewardText}
                      </span>
                    </div>
                    <h3 className="text-2xl font-bold text-white">{currentChallenge.title}</h3>
                    <p className="text-base text-white/90">{currentChallenge.instruction}</p>
                  </div>
                )}

                {/* ROOM EVENT */}
                {state.phase === 'ROOM_EVENT' && currentRoomEvent && (
                  <div className="space-y-3 py-3">
                    <div className="font-pixel text-sm text-[var(--accent)]">🎺 SỰ KIỆN CẢ PHÒNG</div>
                    <h3 className="text-2xl font-bold text-white">{currentRoomEvent.title}</h3>
                    <p className="text-base text-white/90">{currentRoomEvent.description}</p>
                    {currentRoomEvent.mode === 'quiz_race' && state.turn?.question && (
                      <div className="space-y-2 border-t border-white/20 pt-3">
                        <p className="text-lg font-bold">{state.turn.question.prompt}</p>
                        <div className="grid grid-cols-2 gap-2">
                          {state.turn.question.options.map((opt, idx) => (
                            <div key={idx} className="game-card p-2 text-sm">
                              <strong className="text-[var(--accent)]">{String.fromCharCode(65 + idx)}.</strong>{' '}
                              {opt}
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-[var(--text-muted)]">
                          Đã trả lời: {state.turn.roomEventAnswers.length}/{state.teams.length} đoàn
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* RESOLVE TILE */}
                {state.phase === 'RESOLVE_TILE' && (
                  <div className="py-5 text-center space-y-2">
                    <div className="font-pixel text-sm text-[var(--accent)]">✨ KẾT QUẢ Ô ĐÁP XUỐNG</div>
                    <p className="text-xl font-bold text-white">{state.turn?.eventMessage ?? state.lastEventLog}</p>
                  </div>
                )}
              </div>

              {state.lastEventLog && (
                <div className="game-card p-3 text-xs text-[var(--text-muted)]">
                  📜 {state.lastEventLog}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Background>
  );
};
