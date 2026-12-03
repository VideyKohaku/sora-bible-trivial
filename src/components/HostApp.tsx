import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { computeRankings, createDefaultSettings, createInitialGameState, reduce } from '../game/engine';
import { createChristmasPack } from '../game/pack';
import { validateQuestionBank } from '../game/questionValidator';
import { BIBLICAL_TOKENS, BiblicalCharacterSvg } from '../game/themeAssets';
import {
  BoardLength,
  DiceType,
  GameAction,
  GamePack,
  GameState,
  PlayerState,
  Question,
  StyleVariant,
  TeamPreset,
} from '../game/types';
import {
  commitHostState,
  createRoom,
  fetchPendingCommands,
  fetchRoomByCode,
  generateRoomCode,
  generateToken,
  getTransportModeLabel,
  kickPlayerFromRoom,
  RoomCommand,
  subscribeToRoom,
} from '../lib/api';
import { getPublicBaseUrl } from '../lib/supabase';
import { Background, playChiptune, unlockAudio, useCountdown } from './Background';
import { Board } from './Board';

const HOST_SESSION_KEY = 'tqbr_host_session';

interface HostSession {
  roomId: string;
  code: string;
  hostToken: string;
}

interface HostAppProps {
  initialCode?: string;
}

export const HostApp: React.FC<HostAppProps> = ({ initialCode }) => {
  const [pack, setPack] = useState<GamePack>(() => createChristmasPack(48));
  const [questionBank, setQuestionBank] = useState<Question[]>([]);
  const [questionsLoadedLabel, setQuestionsLoadedLabel] = useState<string>('Bộ Giáng Sinh mặc định');
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);

  // Setup state
  const [boardLength, setBoardLength] = useState<BoardLength>(48);
  const [diceType, setDiceType] = useState<DiceType>('d6');
  const [teamCount, setTeamCount] = useState<number>(4);
  const [teamDrafts, setTeamDrafts] = useState<TeamPreset[]>(() => createChristmasPack(48).teamPresets);
  const [styleVariant, setStyleVariant] = useState<StyleVariant>('pixel');
  const [accentColor, setAccentColor] = useState('#E8B73A');
  const [effectsEnabled, setEffectsEnabled] = useState(true);
  const [showOptionsOnPhone, setShowOptionsOnPhone] = useState(false);
  const [singleScreenMode, setSingleScreenMode] = useState(false);

  // Active room state
  const [session, setSession] = useState<HostSession | null>(null);
  const [state, setState] = useState<GameState | null>(null);
  const [undoStack, setUndoStack] = useState<GameState[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Referee modifier inputs
  const [modTeamId, setModTeamId] = useState<string>('team-1');
  const [modTimeSec, setModTimeSec] = useState<string>('20');
  const [modForceHard, setModForceHard] = useState<boolean>(false);
  const [challengeCustomVal, setChallengeCustomVal] = useState<number>(2);

  const stateRef = useRef<GameState | null>(null);
  const sessionRef = useRef<HostSession | null>(null);
  const packRef = useRef<GamePack>(pack);
  const qBankRef = useRef<Question[]>(questionBank);
  const processedCmdIds = useRef<Set<string>>(new Set());

  stateRef.current = state;
  sessionRef.current = session;
  packRef.current = pack;
  qBankRef.current = questionBank;

  const countdown = useCountdown(state?.phaseDeadline ?? null, state?.paused ?? false, state?.pausedRemainingMs ?? null);

  // Dynamic import Question Bank CHỈ ở HostApp (đạt SC-1)
  useEffect(() => {
    let active = true;
    void import('../game/questions').then((mod) => {
      if (active && qBankRef.current.length === 0) {
        setQuestionBank(mod.DEFAULT_CHRISTMAS_QUESTIONS);
        setQuestionsLoadedLabel(`Bộ Giáng Sinh mặc định (${mod.DEFAULT_CHRISTMAS_QUESTIONS.length} câu)`);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Tự khôi phục phòng nếu mở #host=CODE hoặc có session lưu sẵn
  useEffect(() => {
    const raw = localStorage.getItem(HOST_SESSION_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw) as HostSession;
      if (initialCode && saved.code !== initialCode.toUpperCase()) return;
      if (!initialCode) return; // Trên trang '/' chỉ hiện nút khôi phục chứ không tự nhảy
      void resumeRoom(saved);
    } catch {
      localStorage.removeItem(HOST_SESSION_KEY);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const resumeRoom = async (saved: HostSession) => {
    const bundle = await fetchRoomByCode(saved.code);
    if (!bundle) {
      setError(`Phòng ${saved.code} không còn tồn tại.`);
      localStorage.removeItem(HOST_SESSION_KEY);
      return;
    }
    setPack(bundle.packSnapshot);
    setState(bundle.gameState);
    setSession(saved);
  };

  const dispatchHostAction = useCallback(
    async (action: GameAction, extraCmdIds?: { processed?: string[]; rejected?: string[] }) => {
      const cur = stateRef.current;
      const sess = sessionRef.current;
      if (!cur || !sess) return;

      const next = reduce(cur, action, {
        pack: packRef.current,
        questionBank: qBankRef.current,
        now: Date.now(),
        rng: Math.random,
      });

      if (next === cur && !extraCmdIds?.rejected?.length) return;

      try {
        if (action.type !== 'RESTORE_SNAPSHOT' && action.type !== 'SYNC_PLAYERS' && next !== cur) {
          setUndoStack((prev) => [...prev.slice(-2), cur]);
        }
        const saved = await commitHostState({
          roomId: sess.roomId,
          code: sess.code,
          hostToken: sess.hostToken,
          expectedVersion: cur.stateVersion,
          nextState: next,
          processedCommandIds: extraCmdIds?.processed,
          rejectedCommandIds: extraCmdIds?.rejected,
        });
        setState(saved);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Lỗi đồng bộ state.');
      }
    },
    []
  );

  const handleIncomingCommand = useCallback(
    async (cmd: RoomCommand) => {
      if (processedCmdIds.current.has(cmd.id)) return;
      processedCmdIds.current.add(cmd.id);

      const cur = stateRef.current;
      if (!cur) return;

      let action: GameAction | null = null;
      if (cmd.kind === 'submit_answer') {
        action = {
          type: 'SUBMIT_ANSWER',
          playerId: cmd.player_id,
          choice: Number(cmd.payload?.choice ?? -1),
          receivedAt: new Date(cmd.created_at).getTime(),
        };
      } else if (cmd.kind === 'request_roll') {
        action = { type: 'ROLL', playerId: cmd.player_id };
      } else if (cmd.kind === 'select_target') {
        action = { type: 'SELECT_TARGET', targetTeamId: String(cmd.payload?.targetTeamId ?? '') };
      }

      if (!action) return;
      const preview = reduce(cur, action, {
        pack: packRef.current,
        questionBank: qBankRef.current,
        now: Date.now(),
        rng: Math.random,
      });

      if (preview === cur) {
        await dispatchHostAction({ type: 'SYNC_PLAYERS', players: cur.players }, { rejected: [cmd.id] });
      } else {
        await dispatchHostAction(action, { processed: [cmd.id] });
      }
    },
    [dispatchHostAction]
  );

  // Subscribe realtime + QR + pending commands khi đang host
  useEffect(() => {
    if (!session) return;
    let active = true;

    const joinUrl = `${getPublicBaseUrl()}/#player=${session.code}`;
    void QRCode.toDataURL(joinUrl, { width: 220, margin: 1 }).then((url) => {
      if (active) setQrDataUrl(url);
    });

    // Nạp lệnh pending còn sót (nếu host vừa refresh)
    void fetchPendingCommands(session.roomId, session.code).then(async (cmds) => {
      for (const cmd of cmds) {
        await handleIncomingCommand(cmd);
      }
    });

    const unsubscribe = subscribeToRoom({
      roomId: session.roomId,
      code: session.code,
      onState: () => {
        // Host Controller là single writer; bỏ qua echo của chính mình
      },
      onCommand: (cmd) => {
        void handleIncomingCommand(cmd);
      },
      onPlayersChange: (incomingPlayers) => {
        const cur = stateRef.current;
        if (!cur) return;
        const merged: PlayerState[] = incomingPlayers.map((ip) => {
          const existing = cur.players.find((p) => p.id === ip.id);
          return existing ? { ...ip, role: existing.role, isOnline: existing.isOnline } : ip;
        });
        void dispatchHostAction({ type: 'SYNC_PLAYERS', players: merged });
      },
      onPresenceChange: (onlineIds) => {
        const cur = stateRef.current;
        if (!cur || cur.players.length === 0) return;
        let changed = false;
        const updated = cur.players.map((p) => {
          const online = onlineIds.has(p.id);
          if (p.isOnline !== online) changed = true;
          return { ...p, isOnline: online };
        });
        if (changed) {
          void dispatchHostAction({ type: 'SYNC_PLAYERS', players: updated });
        }
      },
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [session, handleIncomingCommand, dispatchHostAction]);

  // Auto-expire timer ở Host Controller
  useEffect(() => {
    if (!state || state.paused || state.phaseDeadline === null) return;
    if (countdown === 0) {
      void dispatchHostAction({ type: 'TIME_EXPIRED' });
    }
  }, [countdown, state, dispatchHostAction]);

  const handleUploadQuestions = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validateQuestionBank(parsed);
      if (!result.valid) {
        setUploadErrors(result.errors.slice(0, 6));
        return;
      }
      setUploadErrors([]);
      setQuestionBank(result.questions);
      setQuestionsLoadedLabel(`${file.name} (${result.questions.length} câu)`);
    } catch {
      setUploadErrors(['Không đọc được file JSON. Vui lòng kiểm tra cú pháp JSON.']);
    }
  };

  const downloadTemplate = () => {
    const sample = [
      {
        id: 'custom-1',
        type: 'multiple_choice',
        prompt: 'Thiên sứ nào báo tin cho Ma-ri?',
        options: ['Mi-ca-ên', 'Gáp-ri-ên', 'Ra-pha-ên', 'U-ri-ên'],
        answer: 1,
        difficulty: 'easy',
        points: 1,
        timeLimitSec: 20,
        source: 'Lu-ca 1:26',
        explanation: 'Thiên sứ Gáp-ri-ên được sai đến Na-xa-rét.',
        isFinal: false,
      },
    ];
    const blob = new Blob([JSON.stringify(sample, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'question-bank-template.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateRoom = async () => {
    unlockAudio();
    setError(null);
    if (questionBank.length < 4) {
      setError('Cần ít nhất 4 câu hỏi để tạo phòng.');
      return;
    }
    setBusy(true);
    try {
      const basePack = createChristmasPack(boardLength);
      const customizedPack: GamePack = {
        ...basePack,
        theme: {
          ...basePack.theme,
          styleVariant,
          colors: { ...basePack.theme.colors, accent: accentColor },
          effectsEnabled,
        },
        teamPresets: teamDrafts.slice(0, teamCount),
      };

      const code = generateRoomCode();
      const hostToken = generateToken();
      const settings = createDefaultSettings(boardLength);
      settings.diceType = diceType;
      settings.showOptionsOnPhone = showOptionsOnPhone;

      const init = createInitialGameState({
        roomId: generateToken(),
        code,
        pack: customizedPack,
        teamPresets: customizedPack.teamPresets,
        settings,
      });

      const created = await createRoom({
        code,
        hostToken,
        packSnapshot: customizedPack,
        initialState: init,
      });

      const sess: HostSession = { roomId: created.id, code: created.code, hostToken };
      localStorage.setItem(HOST_SESSION_KEY, JSON.stringify(sess));
      window.location.hash = `#host=${created.code}`;
      setPack(created.packSnapshot);
      setState(created.gameState);
      setSession(sess);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tạo phòng.');
    } finally {
      setBusy(false);
    }
  };

  const savedSessionRaw = !session ? localStorage.getItem(HOST_SESSION_KEY) : null;
  let savedSession: HostSession | null = null;
  if (savedSessionRaw) {
    try {
      savedSession = JSON.parse(savedSessionRaw) as HostSession;
    } catch {
      savedSession = null;
    }
  }

  // MÀN HÌNH TẠO PHÒNG (/)
  if (!session || !state) {
    const previewTheme = {
      ...pack.theme,
      styleVariant,
      colors: { ...pack.theme.colors, accent: accentColor },
      effectsEnabled,
    };

    return (
      <Background theme={previewTheme}>
        <div className="mx-auto max-w-4xl p-4 sm:p-8 space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-pixel text-xs text-[var(--accent)]">HOST CONTROLLER</p>
              <h1 className="font-pixel text-2xl sm:text-3xl text-white">ĐƯỜNG ĐẾN BẾT-LÊ-HEM</h1>
              <p className="text-xs text-[var(--text-muted)]">Chế độ kết nối: {getTransportModeLabel()}</p>
            </div>
            {savedSession && (
              <button
                onClick={() => {
                  window.location.hash = `#host=${savedSession!.code}`;
                  void resumeRoom(savedSession!);
                }}
                className="game-btn bg-emerald-600 px-4 py-2 text-xs text-white"
              >
                ▶ Tiếp tục phòng {savedSession.code}
              </button>
            )}
          </header>

          {error && <div className="game-card bg-rose-900/80 p-3 text-sm text-rose-100">{error}</div>}

          <div className="grid gap-5 md:grid-cols-2">
            {/* Cấu hình bàn cờ & giao diện */}
            <div className="game-card p-5 space-y-4">
              <h2 className="font-pixel text-sm text-[var(--accent)]">1. CÀI ĐẶT TRẬN & THEME PIXEL</h2>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-bold">Độ dài Board</label>
                  <select
                    value={boardLength}
                    onChange={(e) => setBoardLength(Number(e.target.value) as BoardLength)}
                    className="w-full border border-white/30 bg-black/40 p-2 text-white"
                  >
                    <option value={24}>24 ô (Demo nhanh)</option>
                    <option value={36}>36 ô (Ngắn ~50p)</option>
                    <option value={48}>48 ô (Chuẩn — mặc định)</option>
                    <option value={60}>60 ô (Dài)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Xúc xắc</label>
                  <select
                    value={diceType}
                    onChange={(e) => setDiceType(e.target.value as DiceType)}
                    className="w-full border border-white/30 bg-black/40 p-2 text-white"
                  >
                    <option value="d6">d6 (1–6 ô, mặc định)</option>
                    <option value="d4">d4 (1–4 ô, board ngắn)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block font-bold">Style giao diện</label>
                  <select
                    value={styleVariant}
                    onChange={(e) => setStyleVariant(e.target.value as StyleVariant)}
                    className="w-full border border-white/30 bg-black/40 p-2 text-white"
                  >
                    <option value="pixel">Pixel (Mặc định)</option>
                    <option value="cozy">Cozy (Bo tròn)</option>
                    <option value="classic">Classic</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Màu nhấn (Accent)</label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-full cursor-pointer bg-black/40 p-1"
                  />
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={effectsEnabled}
                    onChange={(e) => setEffectsEnabled(e.target.checked)}
                  />
                  Hiệu ứng tuyết rơi & sao nhấp nháy
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={showOptionsOnPhone}
                    onChange={(e) => setShowOptionsOnPhone(e.target.checked)}
                  />
                  Hiện chữ đáp án trên phone (cho phòng rộng)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={singleScreenMode}
                    onChange={(e) => setSingleScreenMode(e.target.checked)}
                  />
                  Chế độ 1 màn hình (ẩn đáp án đúng trước khi Reveal)
                </label>
              </div>

              <div className="border-t border-white/15 pt-3 space-y-2 text-xs">
                <div className="font-bold">Bộ câu hỏi: {questionsLoadedLabel}</div>
                <div className="flex flex-wrap gap-2">
                  <label className="game-btn cursor-pointer bg-[var(--bg-card)] px-3 py-1.5 text-white">
                    📂 Upload JSON
                    <input type="file" accept=".json" onChange={handleUploadQuestions} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={downloadTemplate}
                    className="game-btn bg-slate-700 px-3 py-1.5 text-white"
                  >
                    ⬇ Tải file mẫu
                  </button>
                </div>
                {uploadErrors.length > 0 && (
                  <div className="bg-rose-900/70 p-2 text-[11px] text-rose-100">
                    {uploadErrors.map((er, i) => (
                      <div key={i}>• {er}</div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Cấu hình đội & nhân vật Kinh Thánh SVG */}
            <div className="game-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-pixel text-sm text-[var(--accent)]">2. ĐOÀN & NHÂN VẬT SVG</h2>
                <select
                  value={teamCount}
                  onChange={(e) => setTeamCount(Number(e.target.value))}
                  className="border border-white/30 bg-black/40 px-2 py-1 text-xs text-white"
                >
                  {[2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n} đoàn
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {teamDrafts.slice(0, teamCount).map((draft, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-black/25 p-2">
                    <BiblicalCharacterSvg
                      tokenKey={draft.tokenKey}
                      styleVariant={styleVariant}
                      accentColor={draft.color}
                      size={36}
                    />
                    <div className="flex-1 space-y-1">
                      <input
                        value={draft.name}
                        onChange={(e) => {
                          const next = [...teamDrafts];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setTeamDrafts(next);
                        }}
                        className="w-full bg-black/40 px-2 py-1 text-xs font-bold text-white"
                      />
                      <select
                        value={draft.tokenKey}
                        onChange={(e) => {
                          const next = [...teamDrafts];
                          next[idx] = { ...next[idx], tokenKey: e.target.value as TeamPreset['tokenKey'] };
                          setTeamDrafts(next);
                        }}
                        className="w-full bg-black/40 px-1.5 py-0.5 text-[11px] text-[var(--text-muted)]"
                      >
                        {BIBLICAL_TOKENS.map((tk) => (
                          <option key={tk.key} value={tk.key}>
                            {tk.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <button
                onClick={() => void handleCreateRoom()}
                disabled={busy}
                className="game-btn w-full bg-[var(--accent)] py-3 font-pixel text-base text-[#0F1B33]"
              >
                {busy ? 'ĐANG TẠO PHÒNG...' : '🚀 TẠO PHÒNG CHƠI'}
              </button>
            </div>
          </div>
        </div>
      </Background>
    );
  }

  // MÀN HÌNH ĐIỀU KHIỂN TRONG VÁN (#host=CODE)
  const activeTeam = state.teams[state.activeTeamIndex];
  const fullCurrentQuestion = state.turn?.question
    ? questionBank.find((q) => q.id === state.turn!.question!.id)
    : undefined;
  const currentChallenge = state.turn?.challengeId
    ? pack.challenges.find((c) => c.id === state.turn?.challengeId)
    : null;
  const displayUrl = `${window.location.origin}/#display=${state.code}`;
  const playerUrl = `${getPublicBaseUrl()}/#player=${state.code}`;
  const rankings = computeRankings(state);

  return (
    <Background theme={pack.theme}>
      <div className="mx-auto max-w-7xl p-4 space-y-4">
        {/* Top Controls Bar */}
        <header className="game-card flex flex-wrap items-center justify-between gap-3 p-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-lg text-[var(--accent)]">HOST · {state.code}</span>
              <span className="bg-black/40 px-2 py-0.5 text-xs">v{state.stateVersion}</span>
              <span className="bg-emerald-900/70 px-2 py-0.5 text-xs">{state.phase}</span>
              {countdown !== null && (
                <span className="font-pixel bg-black/50 px-2 py-0.5 text-sm text-[var(--accent)]">
                  ⏱ {countdown}s
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-muted)]">{state.lastEventLog}</p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <a
              href={displayUrl}
              target="_blank"
              rel="noreferrer"
              className="game-btn bg-sky-600 px-3 py-1.5 text-white"
            >
              📺 Mở màn hình chiếu (#display)
            </a>
            <button
              onClick={() => void dispatchHostAction({ type: 'TOGGLE_PAUSE' })}
              disabled={state.phase === 'LOBBY' || state.phase === 'GAME_OVER'}
              className="game-btn bg-amber-600 px-3 py-1.5 text-white disabled:opacity-40"
            >
              {state.paused ? '▶ Tiếp tục' : '⏸ Tạm dừng'}
            </button>
            <button
              onClick={() => {
                const prev = undoStack[undoStack.length - 1];
                if (!prev) return;
                setUndoStack((s) => s.slice(0, -1));
                void dispatchHostAction({ type: 'RESTORE_SNAPSHOT', snapshot: prev });
              }}
              disabled={undoStack.length === 0}
              className="game-btn bg-slate-700 px-3 py-1.5 text-white disabled:opacity-40"
            >
              ↩ Hoàn tác ({undoStack.length})
            </button>
            <button
              onClick={() => void dispatchHostAction({ type: 'TOGGLE_LOCK' })}
              className="game-btn bg-slate-700 px-3 py-1.5 text-white"
            >
              {state.isLocked ? '🔓 Mở khóa phòng' : '🔒 Khóa phòng'}
            </button>
            <button
              onClick={() => setSingleScreenMode((v) => !v)}
              className="game-btn bg-slate-700 px-3 py-1.5 text-white"
            >
              {singleScreenMode ? '🙈 Đang ẩn đáp án' : '👁️ Hiện đáp án'}
            </button>
          </div>
        </header>

        {error && <div className="game-card bg-rose-900/85 p-3 text-xs text-rose-100">{error}</div>}

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Cột trái: Luồng điều khiển chính + Board */}
          <div className="space-y-4 lg:col-span-8">
            <div className="game-card-accent p-4 space-y-3">
              {state.phase === 'LOBBY' && (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {qrDataUrl && <img src={qrDataUrl} alt="QR" className="h-28 w-28 bg-white p-1" />}
                    <div className="space-y-1 text-xs">
                      <div className="font-pixel text-base text-[var(--accent)]">MÃ PHÒNG: {state.code}</div>
                      <p className="break-all text-[var(--text-muted)]">{playerUrl}</p>
                      <p>Người chơi đã vào: {state.players.length}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      unlockAudio();
                      void dispatchHostAction({ type: 'START_GAME' });
                    }}
                    className="game-btn bg-[var(--accent)] px-6 py-3 font-pixel text-base text-[#0F1B33]"
                  >
                    ▶ BẮT ĐẦU GAME
                  </button>
                </div>
              )}

              {state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs text-[var(--text-muted)]">Lượt #{state.turn?.turnNumber} · </span>
                      <strong style={{ color: activeTeam?.color }}>{activeTeam?.name}</strong>
                    </div>

                    <div className="flex flex-wrap gap-2 text-xs">
                      {state.phase === 'READ' && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'BEGIN_ANSWER' })}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          ⏱ Mở Trả Lời Ngay
                        </button>
                      )}
                      {(state.phase === 'READ' || state.phase === 'ANSWER') && (
                        <>
                          <button
                            onClick={() => void dispatchHostAction({ type: 'REVEAL' })}
                            className="game-btn bg-emerald-600 px-4 py-2 text-white"
                          >
                            📢 Công Bố Đáp Án
                          </button>
                          <button
                            onClick={() => void dispatchHostAction({ type: 'ADJUST_TIMER', deltaSec: 10 })}
                            className="game-btn bg-slate-700 px-2.5 py-2 text-white"
                          >
                            +10s
                          </button>
                          <button
                            onClick={() => void dispatchHostAction({ type: 'SKIP_QUESTION' })}
                            className="game-btn bg-slate-700 px-2.5 py-2 text-white"
                          >
                            ⏭ Đổi câu
                          </button>
                        </>
                      )}
                      {state.phase === 'REVEAL' && state.turn?.isCorrect && !state.turn.isBonus && !state.turn.isFinal && (
                        <button
                          onClick={() => {
                            playChiptune('roll', pack.theme.soundEnabled);
                            void dispatchHostAction({ type: 'ROLL' });
                          }}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          🎲 Tung Xúc Xắc (Host/Thay Roller)
                        </button>
                      )}
                      {state.phase === 'REVEAL' && (!state.turn?.isCorrect || state.turn.isBonus) && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'NEXT_TURN' })}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          ➡ Lượt Kế Tiếp
                        </button>
                      )}
                      {state.phase === 'MOVE' && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'FINISH_MOVE' })}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          ✨ Xử Lý Ô Đáp Xuống
                        </button>
                      )}
                      {state.phase === 'CHANCE_CARD' && !state.turn?.awaitingSwapTarget && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'APPLY_CHANCE' })}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          🎴 Áp Dụng Thẻ Cơ Hội
                        </button>
                      )}
                      {state.phase === 'CHALLENGE' && currentChallenge && (
                        <>
                          {currentChallenge.variableMax && (
                            <input
                              type="number"
                              min={0}
                              max={currentChallenge.variableMax}
                              value={challengeCustomVal}
                              onChange={(e) => setChallengeCustomVal(Number(e.target.value))}
                              className="w-16 border border-white/40 bg-black/40 px-2 text-center text-white"
                            />
                          )}
                          <button
                            onClick={() =>
                              void dispatchHostAction({
                                type: 'JUDGE_CHALLENGE',
                                passed: true,
                                customValue: currentChallenge.variableMax ? challengeCustomVal : undefined,
                              })
                            }
                            className="game-btn bg-emerald-600 px-4 py-2 text-white"
                          >
                            ✅ Đạt
                          </button>
                          <button
                            onClick={() => void dispatchHostAction({ type: 'JUDGE_CHALLENGE', passed: false })}
                            className="game-btn bg-rose-700 px-4 py-2 text-white"
                          >
                            ❌ Không đạt
                          </button>
                        </>
                      )}
                      {state.phase === 'ROOM_EVENT' && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'RESOLVE_ROOM_EVENT', passed: true })}
                          className="game-btn bg-emerald-600 px-4 py-2 text-white"
                        >
                          🎺 Hoàn Tất Sự Kiện
                        </button>
                      )}
                      {state.phase === 'RESOLVE_TILE' && (
                        <button
                          onClick={() => void dispatchHostAction({ type: 'NEXT_TURN' })}
                          className="game-btn bg-[var(--accent)] px-4 py-2 text-[#0F1B33]"
                        >
                          ➡ Lượt Kế Tiếp
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Swap Target override by Host if needed */}
                  {state.phase === 'CHANCE_CARD' && state.turn?.awaitingSwapTarget && (
                    <div className="flex flex-wrap items-center gap-2 bg-black/30 p-2 text-xs">
                      <span>Hoán đổi vị trí với:</span>
                      {state.teams
                        .filter((t) => t.id !== activeTeam?.id)
                        .map((t) => (
                          <button
                            key={t.id}
                            onClick={() => void dispatchHostAction({ type: 'SELECT_TARGET', targetTeamId: t.id })}
                            className="game-btn bg-slate-700 px-2.5 py-1 text-white"
                          >
                            {t.name} (Ô {t.position + 1})
                          </button>
                        ))}
                    </div>
                  )}

                  {/* Preview câu hỏi + đáp án bí mật cho Host */}
                  {state.turn?.question && (
                    <div className="bg-black/35 p-3 text-sm space-y-1">
                      <div className="font-bold text-white">{state.turn.question.prompt}</div>
                      {(!singleScreenMode || state.phase === 'REVEAL') && fullCurrentQuestion && (
                        <div className="text-xs text-emerald-300">
                          Đáp án đúng: <strong>{String.fromCharCode(65 + fullCurrentQuestion.answer)}</strong> (
                          {fullCurrentQuestion.options[fullCurrentQuestion.answer]}) · {fullCurrentQuestion.source}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {state.phase === 'GAME_OVER' && (
                <div className="text-center space-y-2">
                  <h2 className="font-pixel text-xl text-[var(--accent)]">
                    🏆 {rankings[0]?.name} ĐÃ CHIẾN THẮNG!
                  </h2>
                  <button
                    onClick={() => {
                      localStorage.removeItem(HOST_SESSION_KEY);
                      window.location.hash = '#/';
                      setSession(null);
                      setState(null);
                    }}
                    className="game-btn bg-[var(--accent)] px-4 py-2 text-xs text-[#0F1B33]"
                  >
                    Tạo ván mới
                  </button>
                </div>
              )}
            </div>

            <Board pack={pack} state={state} compact />
          </div>

          {/* Cột phải: Bảng điều chỉnh đội, event phạt/thưởng & quản lý người chơi */}
          <div className="space-y-4 lg:col-span-4">
            {/* Gắn event phạt / thưởng lượt kế tiếp */}
            <div className="game-card p-4 space-y-2.5 text-xs">
              <h3 className="font-pixel text-xs text-[var(--accent)]">⚡ GẮN EVENT PHẠT / THƯỞNG LƯỢT SAU</h3>
              <select
                value={modTeamId}
                onChange={(e) => setModTeamId(e.target.value)}
                className="w-full border border-white/30 bg-black/40 p-1.5 text-white"
              >
                {state.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <span>Thời gian (giây):</span>
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={modTimeSec}
                  onChange={(e) => setModTimeSec(e.target.value)}
                  className="w-20 border border-white/30 bg-black/40 px-2 py-1 text-white"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={modForceHard}
                  onChange={(e) => setModForceHard(e.target.checked)}
                />
                Ép lượt sau rút câu Khó (`hard`)
              </label>
              <button
                onClick={() =>
                  void dispatchHostAction({
                    type: 'SET_TURN_MODIFIER',
                    teamId: modTeamId,
                    modifiers: {
                      answerTimeOverrideSec: Number(modTimeSec) > 0 ? Number(modTimeSec) : undefined,
                      forcedDifficulty: modForceHard ? 'hard' : undefined,
                    },
                  })
                }
                className="game-btn w-full bg-amber-600 py-1.5 text-white"
              >
                Áp dụng cho lượt kế của đoàn
              </button>
            </div>

            {/* Danh sách đội & Override điểm / vị trí / captain */}
            <div className="game-card p-4 space-y-3 text-xs">
              <h3 className="font-pixel text-xs text-[var(--accent)]">👥 ĐOÀN & TRỌNG TÀI</h3>
              {state.teams.map((team) => {
                const members = state.players.filter((p) => p.teamId === team.id);
                return (
                  <div key={team.id} className="border-b border-white/10 pb-2.5 last:border-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold" style={{ color: team.color }}>
                        {team.name} (Ô {team.position + 1} · {team.stars}⭐)
                      </span>
                      <div className="flex gap-1">
                        <button
                          onClick={() => void dispatchHostAction({ type: 'ADJUST_POINTS', teamId: team.id, delta: 1 })}
                          className="bg-emerald-700 px-1.5 py-0.5 text-white"
                        >
                          +1⭐
                        </button>
                        <button
                          onClick={() => void dispatchHostAction({ type: 'ADJUST_POINTS', teamId: team.id, delta: -1 })}
                          className="bg-rose-800 px-1.5 py-0.5 text-white"
                        >
                          -1⭐
                        </button>
                        <button
                          onClick={() =>
                            void dispatchHostAction({
                              type: 'MOVE_TEAM',
                              teamId: team.id,
                              position: Math.max(0, team.position - 1),
                            })
                          }
                          className="bg-slate-700 px-1.5 py-0.5 text-white"
                        >
                          -1ô
                        </button>
                        <button
                          onClick={() =>
                            void dispatchHostAction({
                              type: 'MOVE_TEAM',
                              teamId: team.id,
                              position: Math.min(pack.board.length - 1, team.position + 1),
                            })
                          }
                          className="bg-slate-700 px-1.5 py-0.5 text-white"
                        >
                          +1ô
                        </button>
                      </div>
                    </div>

                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {members.map((m) => (
                        <div
                          key={m.id}
                          className={`flex items-center gap-1 bg-black/35 px-1.5 py-0.5 ${
                            m.id === team.captainId ? 'ring-1 ring-[var(--accent)]' : ''
                          }`}
                        >
                          <span className={m.isOnline ? 'text-emerald-300' : 'text-slate-400'}>●</span>
                          <span>{m.name}</span>
                          {m.id !== team.captainId && (
                            <button
                              title="Đặt làm Captain"
                              onClick={() =>
                                void dispatchHostAction({ type: 'SET_CAPTAIN', teamId: team.id, playerId: m.id })
                              }
                              className="text-[10px] text-[var(--accent)] underline"
                            >
                              👑
                            </button>
                          )}
                          <button
                            title="Kick người chơi"
                            onClick={async () => {
                              await kickPlayerFromRoom({
                                roomId: session.roomId,
                                code: session.code,
                                hostToken: session.hostToken,
                                playerId: m.id,
                              });
                              void dispatchHostAction({
                                type: 'SYNC_PLAYERS',
                                players: state.players.filter((p) => p.id !== m.id),
                              });
                            }}
                            className="text-[10px] text-rose-400"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Background>
  );
};
