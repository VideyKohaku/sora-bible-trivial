import { ReactNode } from 'react';
import { PhasePlaceholder } from '../../components/PhasePlaceholder';
import { CHRISTMAS_PACK } from '../../game/content/packs/christmas';
import { GamePhase } from '../../game/types';
import { useCountdown } from '../../hooks/useCountdown';
import { useRoomSnapshot } from '../../hooks/useRoomSnapshot';
import { useWakeLock } from '../../hooks/useWakeLock';
import { getPublicBaseUrl } from '../../lib/supabase';
import { DisplayContext } from './DisplayContext';
import { useStageScale } from './hooks/useStageScale';
import { Lobby } from './sections/Lobby';

const PHASE_ARTBOARD: Partial<Record<GamePhase, string>> = {
  TURN_START: 'Main (Board)',
  CHOOSE_DIFFICULTY: 'DisplayChoose',
  READ: 'DisplayQuestion',
  ANSWER: 'DisplayQuestion',
  REVEAL: 'DisplayReveal',
  ROLL: 'DisplayLead',
  MOVE: 'Main (Board)',
  RESOLVE_TILE: 'Main (Board)',
  CHANCE_CARD: 'DisplayChance',
  CHALLENGE: 'DisplayChallenge',
  ROOM_EVENT: 'ROOM_EVENT (chưa vẽ)',
  GAME_OVER: 'DisplayResults',
};

function Message({ text }: { text: string }) {
  return <div className="grid h-full place-items-center text-title">{text}</div>;
}

/** Projector view: read-only, 1280×720 logical stage scaled to the screen. */
export function DisplayView({ code }: { code: string; displayKey: string | null }) {
  // shortcut: displayKey is unused until Phase 2 adds joinAsDisplay (system design 13.3).
  const room = useRoomSnapshot(code || null);
  const countdown = useCountdown(room.state);
  const scale = useStageScale();
  useWakeLock();

  let body: ReactNode;
  if (!code) body = <Message text="Thiếu mã phòng trong link màn chiếu." />;
  else if (room.status === 'loading' || room.status === 'idle') body = <Message text="Đang tải phòng..." />;
  else if (room.status !== 'ready' || !room.state || !room.pack) body = <Message text={room.error ?? `Không tìm thấy phòng ${code}.`} />;
  else
    body = (
      <DisplayContext.Provider value={{ state: room.state, pack: room.pack, countdown, playerLink: `${getPublicBaseUrl()}/#player=${code}` }}>
        {room.state.phase === 'LOBBY' ? (
          <Lobby />
        ) : (
          <div className="grid h-full place-items-center">
            <PhasePlaceholder artboard={PHASE_ARTBOARD[room.state.phase] ?? 'Main (Board)'} phase={room.state.phase} />
          </div>
        )}
      </DisplayContext.Provider>
    );

  return (
    <div data-theme={room.pack?.defaultTheme ?? CHRISTMAS_PACK.defaultTheme} className="fixed inset-0 overflow-hidden bg-paper-050">
      {/* Centred by translate, not by layout: a scaled box still takes its full 1280×720 in layout. */}
      <div
        className="absolute top-1/2 left-1/2 h-[720px] w-[1280px] overflow-hidden bg-paper-100 text-ink"
        style={{ transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        {body}
      </div>
    </div>
  );
}
