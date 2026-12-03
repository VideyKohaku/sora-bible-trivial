import React, { useEffect, useRef, useState } from 'react';
import { computeRankings } from '../game/engine';
import { BIBLICAL_TOKENS, BiblicalCharacterSvg } from '../game/themeAssets';
import { GamePack, GameState } from '../game/types';
import {
  fetchRoomByCode,
  getTransportModeLabel,
  joinRoomAsPlayer,
  sendPlayerCommand,
  subscribeToRoom,
} from '../lib/api';
import { Background, useCountdown } from './Background';

interface PlayerSession {
  roomId: string;
  code: string;
  playerId: string;
  teamId: string;
  name: string;
}

const SESSION_KEY = 'tqbr_player_session';

interface PlayerAppProps {
  initialCode?: string;
}

export const PlayerApp: React.FC<PlayerAppProps> = ({ initialCode = '' }) => {
  const [codeInput, setCodeInput] = useState(initialCode.toUpperCase());
  const [nameInput, setNameInput] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [previewPack, setPreviewPack] = useState<GamePack | null>(null);
  const [previewState, setPreviewState] = useState<GameState | null>(null);

  const [session, setSession] = useState<PlayerSession | null>(null);
  const [pack, setPack] = useState<GamePack | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [connected, setConnected] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastTurnAlert = useRef<string>('');

  const countdown = useCountdown(state?.phaseDeadline ?? null, state?.paused ?? false, state?.pausedRemainingMs ?? null);

  // Auto-rejoin nếu đã lưu session khớp mã phòng
  useEffect(() => {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as PlayerSession;
      if (!initialCode || saved.code === initialCode.toUpperCase()) {
        void (async () => {
          const bundle = await fetchRoomByCode(saved.code);
          if (!bundle) {
            localStorage.removeItem(SESSION_KEY);
            return;
          }
          const stillExists =
            bundle.gameState.players.length === 0 ||
            bundle.gameState.players.some((p) => p.id === saved.playerId);
          if (!stillExists) {
            localStorage.removeItem(SESSION_KEY);
            setError('Bạn đã được mời rời khỏi phòng.');
            return;
          }
          setPack(bundle.packSnapshot);
          setState(bundle.gameState);
          setSession(saved);
        })();
      }
    } catch {
      localStorage.removeItem(SESSION_KEY);
    }
  }, [initialCode]);

  // Nếu có initialCode mà chưa join, load danh sách đội để chọn
  useEffect(() => {
    if (session || codeInput.trim().length < 4) return;
    let active = true;
    const loadPreview = async () => {
      const bundle = await fetchRoomByCode(codeInput.trim());
      if (!active) return;
      if (bundle) {
        setPreviewPack(bundle.packSnapshot);
        setPreviewState(bundle.gameState);
        if (!selectedTeamId && bundle.gameState.teams[0]) {
          setSelectedTeamId(bundle.gameState.teams[0].id);
        }
        setError(null);
      }
    };
    void loadPreview();
    return () => {
      active = false;
    };
  }, [codeInput, session, selectedTeamId]);

  // Subscribe realtime khi đã vào phòng
  useEffect(() => {
    if (!session) return;
    setConnected(true);
    const unsubscribe = subscribeToRoom({
      roomId: session.roomId,
      code: session.code,
      playerId: session.playerId,
      onState: (next) => {
        setConnected(true);
        setState((prev) => {
          if (prev && next.stateVersion < prev.stateVersion) return prev;
          return next;
        });
      },
      onPlayersChange: (players) => {
        if (players.length > 0 && !players.some((p) => p.id === session.playerId)) {
          localStorage.removeItem(SESSION_KEY);
          setSession(null);
          setState(null);
          setError('Bạn đã bị Host xóa khỏi phòng.');
        }
      },
    });
    return () => unsubscribe();
  }, [session]);

  const myPlayer = state?.players.find((p) => p.id === session?.playerId);
  const myTeam = state?.teams.find((t) => t.id === (myPlayer?.teamId ?? session?.teamId));
  const activeTeam = state ? state.teams[state.activeTeamIndex] : undefined;
  const isMyTeamsTurn = Boolean(myTeam && activeTeam && myTeam.id === activeTeam.id);
  const isCaptain = Boolean(myTeam && session && myTeam.captainId === session.playerId);
  const isRoller = Boolean(myTeam && session && myTeam.rollerId === session.playerId);

  // Rung nhẹ khi đến lượt bấm của Captain / Roller
  useEffect(() => {
    if (!state || !session || !('vibrate' in navigator)) return;
    const isMyAction =
      (state.phase === 'ANSWER' && isMyTeamsTurn && isCaptain) ||
      (state.phase === 'ROLL' && isMyTeamsTurn && isRoller) ||
      (state.phase === 'ROOM_EVENT' && state.turn?.question && isCaptain);

    const key = `${state.stateVersion}-${state.phase}`;
    if (isMyAction && lastTurnAlert.current !== key) {
      lastTurnAlert.current = key;
      navigator.vibrate?.(120);
    }
  }, [state, session, isMyTeamsTurn, isCaptain, isRoller]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!codeInput.trim() || !nameInput.trim()) {
      setError('Vui lòng nhập mã phòng và tên của bạn.');
      return;
    }
    setBusy(true);
    try {
      const bundle = await fetchRoomByCode(codeInput.trim());
      if (!bundle) {
        setError('Không tìm thấy phòng với mã này.');
        return;
      }
      if (bundle.gameState.isLocked) {
        setError('Phòng đã được Host khóa, không thể vào thêm.');
        return;
      }
      const teamId = selectedTeamId || bundle.gameState.teams[0]?.id;
      if (!teamId) {
        setError('Phòng chưa có đội nào.');
        return;
      }

      const player = await joinRoomAsPlayer({
        roomId: bundle.id,
        code: bundle.code,
        teamId,
        name: nameInput.trim(),
      });

      const nextSession: PlayerSession = {
        roomId: bundle.id,
        code: bundle.code,
        playerId: player.id,
        teamId,
        name: player.name,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
      setPack(bundle.packSnapshot);
      setState(bundle.gameState);
      setSession(nextSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối phòng.');
    } finally {
      setBusy(false);
    }
  };

  const submitAnswer = async (choice: number) => {
    if (!session || !state) return;
    setBusy(true);
    try {
      await sendPlayerCommand({
        roomId: session.roomId,
        code: session.code,
        playerId: session.playerId,
        turnNumber: state.turn?.turnNumber ?? 0,
        kind: 'submit_answer',
        payload: { choice },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không gửi được đáp án.');
    } finally {
      setBusy(false);
    }
  };

  const requestRoll = async () => {
    if (!session || !state) return;
    setBusy(true);
    try {
      await sendPlayerCommand({
        roomId: session.roomId,
        code: session.code,
        playerId: session.playerId,
        turnNumber: state.turn?.turnNumber ?? 0,
        kind: 'request_roll',
        payload: {},
      });
    } finally {
      setBusy(false);
    }
  };

  const selectSwapTarget = async (targetTeamId: string) => {
    if (!session || !state) return;
    setBusy(true);
    try {
      await sendPlayerCommand({
        roomId: session.roomId,
        code: session.code,
        playerId: session.playerId,
        turnNumber: state.turn?.turnNumber ?? 0,
        kind: 'select_target',
        payload: { targetTeamId },
      });
    } finally {
      setBusy(false);
    }
  };

  // MÀN HÌNH JOIN
  if (!session || !state || !pack) {
    const theme = previewPack?.theme ?? {
      styleVariant: 'pixel' as const,
      colors: {
        bgCanvas: '#0F1B33',
        bgSurface: '#172748',
        bgCard: '#0B3D2E',
        accent: '#E8B73A',
        accentSecondary: '#B3202A',
        textPrimary: '#F7F5EE',
        textMuted: '#B8C4DD',
      },
      effectsEnabled: true,
      soundEnabled: false,
    };

    return (
      <Background theme={theme}>
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-4">
          <div className="game-card p-5 space-y-4">
            <div className="text-center">
              <p className="font-pixel text-xs text-[var(--accent)]">REMOTE NGƯỜI CHƠI</p>
              <h1 className="mt-1 font-pixel text-xl text-white">THAM GIA ĐOÀN LỮ HÀNH</h1>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Chế độ: {getTransportModeLabel()}</p>
            </div>

            {error && <div className="bg-rose-900/80 p-2.5 text-xs text-rose-200">{error}</div>}

            <form onSubmit={handleJoin} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold">Mã phòng</label>
                <input
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  placeholder="VD: XMAS1"
                  maxLength={8}
                  className="w-full border-2 border-white/40 bg-black/30 p-2.5 font-pixel text-lg tracking-widest text-white uppercase"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold">Tên của bạn</label>
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Nhập tên hiển thị..."
                  maxLength={24}
                  className="w-full border-2 border-white/40 bg-black/30 p-2.5 text-base text-white"
                />
              </div>

              {previewState && (
                <div>
                  <label className="mb-1.5 block text-xs font-bold">
                    Chọn {previewPack?.labels.team ?? 'Đoàn'} của bạn
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {previewState.teams.map((t) => {
                      const active = (selectedTeamId || previewState.teams[0]?.id) === t.id;
                      const meta = BIBLICAL_TOKENS.find((b) => b.key === t.tokenKey);
                      return (
                        <button
                          type="button"
                          key={t.id}
                          onClick={() => setSelectedTeamId(t.id)}
                          className={`game-card flex items-center gap-2 p-2 text-left ${
                            active ? 'ring-2 ring-[var(--accent)] bg-emerald-900/50' : 'opacity-80'
                          }`}
                          style={{ borderColor: active ? 'var(--accent)' : t.color }}
                        >
                          <BiblicalCharacterSvg
                            tokenKey={t.tokenKey}
                            styleVariant={theme.styleVariant}
                            accentColor={t.color}
                            size={32}
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold" style={{ color: t.color }}>
                              {t.name}
                            </div>
                            <div className="truncate text-[10px] text-[var(--text-muted)]">{meta?.label}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="game-btn w-full bg-[var(--accent)] py-3 font-pixel text-base text-[#0F1B33] disabled:opacity-50"
              >
                {busy ? 'ĐANG VÀO...' : 'VÀO PHÒNG'}
              </button>
            </form>
          </div>
        </div>
      </Background>
    );
  }

  // MÀN HÌNH REMOTE TRONG VÁN
  const roleLabel = isCaptain && isRoller ? 'Captain & Roller' : isCaptain ? 'Captain' : isRoller ? 'Roller' : 'Advisor';
  const myRoomEventAns = state.turn?.roomEventAnswers.find((a) => a.teamId === myTeam?.id);
  const rankings = computeRankings(state);
  const myRank = rankings.findIndex((t) => t.id === myTeam?.id) + 1;

  return (
    <Background theme={pack.theme}>
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-between p-4">
        {/* Header thông tin người chơi */}
        <header className="game-card flex items-center justify-between p-3" style={{ borderColor: myTeam?.color }}>
          <div className="flex items-center gap-2.5">
            {myTeam && (
              <BiblicalCharacterSvg
                tokenKey={myTeam.tokenKey}
                styleVariant={pack.theme.styleVariant}
                accentColor={myTeam.color}
                size={38}
              />
            )}
            <div>
              <div className="text-sm font-bold text-white">
                {session.name}{' '}
                <span className="bg-black/40 px-1.5 py-0.5 text-[10px] font-pixel text-[var(--accent)]">
                  {roleLabel}
                </span>
              </div>
              <div className="text-xs" style={{ color: myTeam?.color }}>
                {myTeam?.name} · Ô {myTeam ? myTeam.position + 1 : 1} · {myTeam?.stars ?? 0} ⭐
              </div>
            </div>
          </div>
          <div className="text-right">
            <span className={`inline-block h-2.5 w-2.5 ${connected ? 'bg-emerald-400' : 'bg-rose-500'}`} />
            <div className="font-pixel text-[10px] text-[var(--text-muted)]">{state.code}</div>
          </div>
        </header>

        {/* Nội dung chính theo phase */}
        <main className="my-4 flex-1 flex flex-col justify-center">
          {state.paused && (
            <div className="game-card-accent p-6 text-center">
              <p className="font-pixel text-lg text-[var(--accent)]">⏸ ĐANG TẠM DỪNG</p>
              <p className="mt-2 text-sm text-[var(--text-muted)]">Vui lòng chờ Host tiếp tục.</p>
            </div>
          )}

          {!state.paused && state.phase === 'LOBBY' && (
            <div className="game-card p-6 text-center space-y-2">
              <p className="font-pixel text-base text-[var(--accent)]">ĐANG CHỜ HOST BẮT ĐẦU</p>
              <p className="text-sm text-[var(--text-muted)]">Hãy đặt điện thoại xuống và nhìn lên màn hình lớn!</p>
            </div>
          )}

          {!state.paused && state.phase === 'READ' && (
            <div className="game-card p-6 text-center space-y-3">
              <div className="font-pixel text-2xl text-[var(--accent)]">👀 NHÌN LÊN MÀN HÌNH</div>
              <p className="text-sm text-[var(--text-muted)]">
                {isMyTeamsTurn
                  ? 'Đoàn của bạn chuẩn bị trả lời. Hãy lắng nghe Host đọc câu hỏi!'
                  : `${activeTeam?.name} đang nghe câu hỏi.`}
              </p>
            </div>
          )}

          {!state.paused && state.phase === 'ANSWER' && (
            <div className="space-y-4">
              {countdown !== null && (
                <div className="text-center font-pixel text-4xl text-[var(--accent)]">{countdown}s</div>
              )}

              {!isMyTeamsTurn && (
                <div className="game-card p-6 text-center">
                  <p className="font-bold text-lg" style={{ color: activeTeam?.color }}>
                    {activeTeam?.name} đang suy nghĩ...
                  </p>
                </div>
              )}

              {isMyTeamsTurn && !isCaptain && (
                <div className="game-card-accent p-6 text-center space-y-2">
                  <p className="font-pixel text-base text-[var(--accent)]">🗣️ BÀN BẠC CÙNG ĐOÀN!</p>
                  <p className="text-sm text-white">
                    Hãy thống nhất đáp án với Captain của bạn. Không cần bấm trên máy.
                  </p>
                </div>
              )}

              {isMyTeamsTurn && isCaptain && state.turn?.selectedAnswer !== null && (
                <div className="game-card-accent p-6 text-center space-y-2">
                  <p className="font-pixel text-lg text-emerald-300">
                    ✅ ĐÃ KHÓA ĐÁP ÁN {String.fromCharCode(65 + (state.turn?.selectedAnswer ?? 0))}
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">Chờ Host công bố kết quả...</p>
                </div>
              )}

              {isMyTeamsTurn && isCaptain && state.turn?.selectedAnswer === null && (
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      disabled={busy}
                      onClick={() => void submitAnswer(idx)}
                      className="game-btn flex min-h-[110px] flex-col items-center justify-center bg-[var(--bg-card)] p-3 text-white hover:brightness-110"
                    >
                      <span className="font-pixel text-4xl text-[var(--accent)]">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      {state.settings.showOptionsOnPhone && state.turn?.question && (
                        <span className="mt-1 line-clamp-2 text-xs font-normal">
                          {state.turn.question.options[idx]}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!state.paused && state.phase === 'REVEAL' && (
            <div className="game-card-accent p-6 text-center space-y-2">
              <div className="font-pixel text-2xl">
                {state.turn?.isCorrect ? '🎉 TRẢ LỜI ĐÚNG!' : '😢 CHƯA ĐÚNG'}
              </div>
              <p className="text-sm text-[var(--text-muted)]">Nhìn lên màn hình lớn để xem giải thích.</p>
            </div>
          )}

          {!state.paused && state.phase === 'ROLL' && (
            <div className="text-center">
              {isMyTeamsTurn && isRoller ? (
                <button
                  disabled={busy}
                  onClick={() => void requestRoll()}
                  className="game-btn w-full bg-[var(--accent)] py-10 font-pixel text-2xl text-[#0F1B33]"
                >
                  🎲 TUNG XÚC XẮC!
                </button>
              ) : (
                <div className="game-card p-6">
                  <p className="font-bold">Chờ {activeTeam?.name} tung xúc xắc...</p>
                </div>
              )}
            </div>
          )}

          {!state.paused &&
            state.phase === 'CHANCE_CARD' &&
            state.turn?.awaitingSwapTarget &&
            isMyTeamsTurn &&
            isCaptain && (
              <div className="game-card-accent p-4 space-y-3">
                <p className="font-pixel text-sm text-[var(--accent)]">CHỌN ĐOÀN ĐỂ ĐỔI VỊ TRÍ</p>
                <div className="space-y-2">
                  {state.teams
                    .filter((t) => t.id !== myTeam?.id)
                    .map((t) => (
                      <button
                        key={t.id}
                        disabled={busy}
                        onClick={() => void selectSwapTarget(t.id)}
                        className="game-btn flex w-full items-center justify-between bg-[var(--bg-surface)] p-3 text-white"
                      >
                        <span style={{ color: t.color }}>{t.name}</span>
                        <span className="text-xs">Ô {t.position + 1}</span>
                      </button>
                    ))}
                </div>
              </div>
            )}

          {!state.paused && state.phase === 'ROOM_EVENT' && state.turn?.question && (
            <div className="space-y-3">
              {countdown !== null && (
                <div className="text-center font-pixel text-3xl text-[var(--accent)]">{countdown}s</div>
              )}
              {!isCaptain ? (
                <div className="game-card p-6 text-center">
                  Cả phòng đang thi tốc độ! Hãy nhắc Captain bấm đáp án thật nhanh!
                </div>
              ) : myRoomEventAns ? (
                <div className="game-card-accent p-6 text-center">
                  Đã gửi đáp án {String.fromCharCode(65 + myRoomEventAns.choice)}!
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      disabled={busy}
                      onClick={() => void submitAnswer(idx)}
                      className="game-btn min-h-[96px] bg-[var(--bg-card)] font-pixel text-3xl text-[var(--accent)]"
                    >
                      {String.fromCharCode(65 + idx)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {!state.paused &&
            (state.phase === 'MOVE' ||
              state.phase === 'RESOLVE_TILE' ||
              state.phase === 'CHALLENGE' ||
              (state.phase === 'CHANCE_CARD' && !state.turn?.awaitingSwapTarget) ||
              (state.phase === 'ROOM_EVENT' && !state.turn?.question)) && (
              <div className="game-card p-6 text-center space-y-2">
                <p className="font-pixel text-base text-[var(--accent)]">👀 NHÌN LÊN MÀN HÌNH LỚN</p>
                <p className="text-sm text-white/90">{state.turn?.eventMessage ?? state.lastEventLog}</p>
              </div>
            )}

          {state.phase === 'GAME_OVER' && (
            <div className="game-card-accent p-6 text-center space-y-2">
              <div className="font-pixel text-2xl text-[var(--accent)]">🏆 HẠNG #{myRank}</div>
              <p className="text-sm text-white">
                {myTeam?.name}: {myTeam?.stars} ⭐ (Ô {(myTeam?.position ?? 0) + 1})
              </p>
            </div>
          )}
        </main>

        <footer className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>{getTransportModeLabel()}</span>
          <button
            onClick={() => {
              localStorage.removeItem(SESSION_KEY);
              setSession(null);
              setState(null);
            }}
            className="underline"
          >
            Thoát phòng
          </button>
        </footer>
      </div>
    </Background>
  );
};
