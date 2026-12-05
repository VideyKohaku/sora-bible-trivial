import { CenterMessage } from '../../components/CenterMessage';
import { PhasePlaceholder } from '../../components/PhasePlaceholder';
import { useRoomSnapshot } from '../../hooks/useRoomSnapshot';
import { CHRISTMAS_PACK } from '../../game/content/packs/christmas';
import { Button } from '../../ui';
import { usePlayerSession, useKickWatch } from './hooks/usePlayerSession';
import { useSendCommand } from './hooks/useSendCommand';
import { PlayerContext } from './PlayerContext';
import { Join } from './sections/Join';
import { Lobby } from './sections/Lobby';

const PHASE_ARTBOARD: Record<string, string> = {
  CHOOSE_DIFFICULTY: 'PhoneChoose',
  READ: 'PhoneRead',
  ANSWER: 'PhoneAnswer / PhoneAdvisor',
  REVEAL: 'PhoneReveal',
  ROLL: 'PhoneLead',
  CHANCE_CARD: 'PhoneSwap',
  GAME_OVER: 'PhoneResults',
};

export function PlayerApp({ code }: { code: string }) {
  const { session, join, leave } = usePlayerSession(code);
  const room = useRoomSnapshot(session?.code ?? null, { playerId: session?.playerId });
  const sendCommand = useSendCommand(session, room.state);
  useKickWatch(room.state, session, leave);

  const body = (() => {
    if (!session) return <Join initialCode={code} join={join} />;
    if (room.status === 'loading' || room.status === 'idle') return <CenterMessage title="Đang vào phòng..." />;
    if (room.status !== 'ready' || !room.state || !room.pack)
      return (
        <CenterMessage title="Không vào được phòng" tone="berry">
          <p className="mt-0">{room.error ?? `Phòng ${session.code} không còn tồn tại.`}</p>
          <Button variant="primary" onClick={leave}>Nhập mã khác</Button>
        </CenterMessage>
      );

    const me = room.state.players.find((p) => p.id === session.playerId) ?? null;
    const myTeam = room.state.teams.find((t) => t.id === session.teamId) ?? null;
    return (
      <PlayerContext.Provider value={{ state: room.state, pack: room.pack, me, myTeam, sendCommand, leave }}>
        {room.state.phase === 'LOBBY' ? (
          <Lobby />
        ) : (
          <div className="p-4">
            <PhasePlaceholder artboard={PHASE_ARTBOARD[room.state.phase] ?? 'PhoneRead'} phase={room.state.phase} />
          </div>
        )}
      </PlayerContext.Provider>
    );
  })();

  return (
    <div data-theme={room.pack?.defaultTheme ?? CHRISTMAS_PACK.defaultTheme} className="min-h-dvh bg-paper-100 text-ink">
      {body}
    </div>
  );
}
