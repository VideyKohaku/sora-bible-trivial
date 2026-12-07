import { useRef } from 'react';
import { CenterMessage } from '../../components/CenterMessage';
import { RoomHandlers, useRoomSnapshot } from '../../hooks/useRoomSnapshot';
import { useWakeLock } from '../../hooks/useWakeLock';
import { getPublicBaseUrl } from '../../lib/supabase';
import { Button } from '../../ui';
import { HostContext } from './HostContext';
import { useAutoAdvance } from './hooks/useAutoAdvance';
import { useCommandInbox } from './hooks/useCommandInbox';
import { useHostController } from './hooks/useHostController';
import { useHostSession } from './hooks/useHostSession';
import { HostControl } from './sections/HostControl';
import { Lobby } from './sections/Lobby';
import { Setup } from './sections/Setup';

export function HostApp({ code }: { code: string | null }) {
  const session = useHostSession(code);
  const handlers = useRef<RoomHandlers>({});
  const room = useRoomSnapshot(session.hostToken ? code : null, { handlers });
  const { dispatch, error, undo, undoCount } = useHostController(room, session.hostToken);
  useCommandInbox(handlers, room.state, dispatch);
  useAutoAdvance(room.state, dispatch);
  useWakeLock(Boolean(code));

  const body = (() => {
    if (!code) return <Setup session={session} />;
    if (!session.hostToken)
      return (
        <CenterMessage title={`Không có quyền host phòng ${code}`} tone="berry">
          <p className="mt-0">Trình duyệt này không giữ mã host của phòng. Mở lại trên máy đã tạo phòng, hoặc tạo phòng mới.</p>
          <Button variant="primary" onClick={() => (window.location.hash = '')}>Tạo phòng mới</Button>
        </CenterMessage>
      );
    if (room.status === 'loading' || room.status === 'idle') return <CenterMessage title="Đang tải phòng..." />;
    if (room.status !== 'ready' || !room.state || !room.pack)
      return (
        <CenterMessage title={`Không mở được phòng ${code}`} tone="berry">
          <p className="m-0">{room.error ?? 'Phòng không còn tồn tại.'}</p>
        </CenterMessage>
      );

    const base = getPublicBaseUrl();
    return (
      <HostContext.Provider
        value={{
          code,
          state: room.state,
          pack: room.pack,
          dispatch,
          hostToken: session.hostToken,
          // shortcut: the display link has no key (k=) until Phase 2 adds display_key to createRoom.
          links: { player: `${base}/#player=${code}`, display: `${base}/#display=${code}` },
        }}
      >
        {room.state.phase === 'LOBBY' ? <Lobby /> : <HostControl undo={undo} undoCount={undoCount} />}
      </HostContext.Provider>
    );
  })();

  return (
    <div data-theme="light" className="min-h-dvh bg-paper-100 text-ink">
      {error ? <div className="bg-berry px-4 py-2 text-label text-on-berry">Lỗi ghi trạng thái: {error}</div> : null}
      {body}
    </div>
  );
}
