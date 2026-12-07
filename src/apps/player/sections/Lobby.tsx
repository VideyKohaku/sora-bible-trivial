import { Button, TeamChip, TileLegend } from '../../../ui';
import { usePlayer } from '../PlayerContext';

/** PhoneLobby: my team, waiting for the host, compact tile legend. */
export function Lobby() {
  const { state, pack, me, myTeam, leave } = usePlayer();
  const mates = myTeam ? state.players.filter((player) => player.teamId === myTeam.id) : [];
  return (
    <main className="mx-auto grid max-w-sm gap-3 p-4">
      <p className="m-0 text-center text-label text-ink-muted">Phòng {state.code}</p>
      {myTeam ? <TeamChip team={myTeam.color} name={myTeam.name} avatar={myTeam.avatar} motto={me ? `Bạn: ${me.name}` : 'Đang chờ host xác nhận...'} /> : null}
      <p className="m-0 text-center text-body-lg">Chờ host bắt đầu hành trình...</p>
      {mates.length ? <p className="m-0 text-center text-label text-ink-muted">Cùng đoàn: {mates.map((player) => player.name).join(', ')}</p> : null}
      <TileLegend variant="compact" finishIconSrc={pack.finish.icon} />
      <Button onClick={leave}>Rời phòng</Button>
    </main>
  );
}
