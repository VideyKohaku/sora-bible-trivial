import { ReactNode } from 'react';
import { CHRISTMAS_PACK } from '../../game/content/packs/christmas';
import { useCountdown } from '../../hooks/useCountdown';
import { useRoomSnapshot } from '../../hooks/useRoomSnapshot';
import { useWakeLock } from '../../hooks/useWakeLock';
import { getPublicBaseUrl } from '../../lib/supabase';
import { DisplayContext } from './DisplayContext';
import { useStageScale } from './hooks/useStageScale';
import { Game } from './sections/Game';
import { Lobby } from './sections/Lobby';

function Message({ text }: { text: string }) {
  return <div className="grid h-full place-items-center text-title">{text}</div>;
}

/** Projector view: read-only, 1280×720 logical stage scaled to the screen. */
export function DisplayView({ code, displayKey }: { code: string; displayKey: string | null }) {
  // Without a key this only works in the host's own browser (system design 13.3).
  const room = useRoomSnapshot(code || null, { displayKey: displayKey ?? undefined });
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
        {room.state.phase === 'LOBBY' ? <Lobby /> : <Game />}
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
