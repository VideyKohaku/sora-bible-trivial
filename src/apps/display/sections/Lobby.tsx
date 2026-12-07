import { Panel, RoomCode, TeamChip } from '../../../ui';
import { useDisplay } from '../DisplayContext';
import { useQrDataUrl } from '../hooks/useQrDataUrl';

/** DisplayLobby: hero, room code, QR to join, teams with player counts. */
export function Lobby() {
  const { state, pack, playerLink } = useDisplay();
  const qrDataUrl = useQrDataUrl(playerLink);
  const hero = pack.heroArt[pack.defaultTheme];

  return (
    <div className="grid h-full grid-cols-[1fr_400px] gap-8 p-10">
      <div className="flex min-h-0 flex-col gap-4">
        {hero ? <img src={hero} alt={pack.name} className="max-h-[300px] w-full object-contain pixelated" /> : null}
        <h1 className="m-0 font-pixel text-[44px] leading-tight">{pack.name}</h1>
        <div className="flex flex-wrap gap-x-6">
          {state.teams.map((team) => (
            <TeamChip
              key={team.id}
              team={team.color}
              name={team.name}
              avatar={team.avatar}
              motto={`${state.players.filter((player) => player.teamId === team.id).length} người`}
            />
          ))}
        </div>
      </div>
      <div className="flex flex-col items-center gap-4">
        <RoomCode code={state.code} hint={state.isLocked ? 'Phòng đã khóa' : 'Quét mã hoặc nhập mã để vào'} />
        <Panel className="grid place-items-center">
          {qrDataUrl ? <img src={qrDataUrl} alt="Mã QR vào phòng" width={240} height={240} className="pixelated" /> : <div className="h-60 w-60" />}
        </Panel>
      </div>
    </div>
  );
}
