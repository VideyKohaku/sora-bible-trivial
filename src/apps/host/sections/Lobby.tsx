import { useState } from 'react';
import { transport } from '../../../transport';
import { Button, Icon, Panel, RoomCode, TeamChip } from '../../../ui';
import { useHost } from '../HostContext';
import { TeamProfile, TeamProfileEditor } from './TeamProfileEditor';

function LinkRow({ label, url }: { label: string; url: string }) {
  return (
    <div className="mb-3">
      <div className="text-label">{label}</div>
      <div className="flex items-center gap-2">
        <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sky">{url}</a>
        <Button onClick={() => void navigator.clipboard?.writeText(url)}>Chép</Button>
      </div>
    </div>
  );
}

/** HostLobby: links, teams (editable name + avatar) with their players, lock, start. */
export function Lobby() {
  const { code, state, pack, dispatch, hostToken, links } = useHost();
  const [editing, setEditing] = useState<{ teamId: string; draft: TeamProfile } | null>(null);

  const save = () => {
    if (!editing) return;
    void dispatch({ type: 'SET_TEAM_PROFILE', teamId: editing.teamId, name: editing.draft.name, avatarKey: editing.draft.avatarKey });
    setEditing(null);
  };

  const kick = (playerId: string) => void transport.kickPlayer({ roomId: state.roomId, code, hostToken, playerId });

  return (
    <main className="mx-auto grid max-w-5xl gap-4 p-6 md:grid-cols-[1fr_320px]">
      <div>
        <Panel title="Các đoàn" icon="users">
          <div className="grid gap-3">
            {state.teams.map((team) => {
              const players = state.players.filter((player) => player.teamId === team.id);
              return (
                <div key={team.id}>
                  <div className="flex items-center gap-2">
                    <TeamChip team={team.color} name={team.name} avatar={team.avatar} motto={`${players.length} người`} />
                    {editing?.teamId !== team.id ? (
                      <Button onClick={() => setEditing({ teamId: team.id, draft: { name: team.name, avatarKey: team.tokenKey } })}>Sửa</Button>
                    ) : null}
                  </div>
                  {editing?.teamId === team.id ? (
                    <div className="frame mt-2 bg-paper-100 p-2 [--drop:0px]">
                      <TeamProfileEditor
                        team={team.color}
                        value={editing.draft}
                        library={pack.avatarLibrary}
                        taken={new Set(state.teams.filter((other) => other.id !== team.id).map((other) => other.tokenKey))}
                        onChange={(draft) => setEditing({ teamId: team.id, draft })}
                      />
                      <div className="flex gap-2">
                        <Button variant="primary" disabled={!editing.draft.name.trim()} onClick={save}>Lưu</Button>
                        <Button onClick={() => setEditing(null)}>Hủy</Button>
                      </div>
                    </div>
                  ) : null}
                  <ul className="m-0 mt-1 list-none pl-4">
                    {players.map((player) => (
                      <li key={player.id} className="flex items-center gap-2 text-body">
                        <span className={player.isOnline ? 'text-grass-ink' : 'text-ink-muted'}>{player.isOnline ? '●' : '○'}</span>
                        <span className="flex-1">{player.name}</span>
                        <Button variant="danger" onClick={() => kick(player.id)}>Mời ra</Button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <div>
        <RoomCode code={code} hint={state.isLocked ? 'Phòng đã khóa' : 'Người chơi nhập mã này'} />
        <Panel title="Liên kết" icon="phone">
          <LinkRow label="Màn chiếu (Display)" url={links.display} />
          <LinkRow label="Người chơi" url={links.player} />
        </Panel>
        <Button icon={state.isLocked ? 'check' : 'alert'} block onClick={() => void dispatch({ type: 'TOGGLE_LOCK' })}>
          {state.isLocked ? 'Mở khóa phòng' : 'Khóa phòng'}
        </Button>
        <Button variant="primary" size="lg" icon="flag" block onClick={() => void dispatch({ type: 'START_GAME' })}>
          Bắt đầu
        </Button>
        {state.players.length === 0 ? (
          <p className="flex items-center gap-1 text-caption text-ink-muted">
            <Icon name="alert" size={12} /> Chưa có người chơi: host sẽ phải bấm thay cho các đoàn.
          </p>
        ) : null}
      </div>
    </main>
  );
}
