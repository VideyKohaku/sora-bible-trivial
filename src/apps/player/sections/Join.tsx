import { useState } from 'react';
import { TeamState } from '../../../game/types';
import { transport } from '../../../transport';
import { Button, Panel, TeamToken, TextField } from '../../../ui';

/** PhoneJoin: room code + name, then pick a team. Form state stays local (system design 5.3). */
export function Join({ initialCode, join }: { initialCode: string; join: (args: { code: string; roomId: string; teamId: string; name: string }) => Promise<void> }) {
  const [code, setCode] = useState(initialCode);
  const [name, setName] = useState('');
  const [room, setRoom] = useState<{ id: string; code: string; teams: TeamState[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setBusy(false);
    }
  };

  const findRoom = () =>
    run(async () => {
      const bundle = await transport.getRoom(code);
      if (!bundle) throw new Error('Không tìm thấy phòng với mã này.');
      if (bundle.gameState.isLocked) throw new Error('Phòng đã bị host khóa.');
      setRoom({ id: bundle.id, code: bundle.code, teams: bundle.gameState.teams });
    });

  const pickTeam = (teamId: string) => run(() => join({ code: room!.code, roomId: room!.id, teamId, name: name.trim() }));

  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="text-center font-pixel text-title">Vào phòng</h1>
      {!room ? (
        <Panel>
          <TextField label="Mã phòng" className="tracking-[0.2em] uppercase" value={code} maxLength={5} autoCapitalize="characters" onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <TextField label="Tên của bạn" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
          <Button variant="primary" size="lg" block disabled={busy || code.trim().length < 4 || !name.trim()} onClick={() => void findRoom()}>
            Tiếp
          </Button>
        </Panel>
      ) : (
        <Panel title="Chọn đoàn" icon="users">
          <div className="grid gap-1">
            {room.teams.map((team) => (
              <button
                key={team.id}
                type="button"
                disabled={busy}
                onClick={() => void pickTeam(team.id)}
                className="frame press focus-ring m-[2px_2px_6px] flex cursor-pointer items-center gap-3 border-0 bg-paper-200 p-2 text-left text-body-lg font-semibold text-ink"
              >
                <TeamToken team={team.color} name={team.name} avatar={team.avatar} />
                {team.name}
              </button>
            ))}
          </div>
          <Button onClick={() => setRoom(null)}>Quay lại</Button>
        </Panel>
      )}
      {error ? <p className="text-center text-label text-berry-ink">{error}</p> : null}
    </main>
  );
}
