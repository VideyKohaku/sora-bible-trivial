import { useState } from 'react';
import { CHRISTMAS_PACK } from '../../../game/content/packs/christmas';
import { BOARD_LENGTHS, MAX_TEAMS, MIN_TEAMS, suggestedSetup } from '../../../game/rules';
import { defaultSettings } from '../../../game/state';
import { BoardLength, DiceType, TeamNumber } from '../../../game/types';
import { transport } from '../../../transport';
import { Button, cx, Panel, TeamToken } from '../../../ui';
import { HostSession } from '../hooks/useHostSession';
import { TeamProfile, TeamProfileEditor } from './TeamProfileEditor';

const PACK = CHRISTMAS_PACK;
const avatarOf = (key: string) => PACK.avatarLibrary.find((avatar) => avatar.key === key)?.src;

/** Slots that come into view keep their preset unless an earlier team took that avatar; then they get the first free one. */
function freeDuplicates(profiles: TeamProfile[], count: number): TeamProfile[] {
  const visible = new Set(profiles.slice(0, count).map((profile) => profile.avatarKey));
  const seen = new Set<string>();
  return profiles.map((profile, i) => {
    if (i >= count) return profile;
    if (!seen.has(profile.avatarKey)) {
      seen.add(profile.avatarKey);
      return profile;
    }
    // The library (26) is far larger than MAX_TEAMS, so a free avatar always exists.
    const free = PACK.avatarLibrary.find((avatar) => !visible.has(avatar.key))!.key;
    visible.add(free);
    seen.add(free);
    return { ...profile, avatarKey: free };
  });
}

const TEAM_COUNTS = Array.from({ length: MAX_TEAMS - MIN_TEAMS + 1 }, (_, i) => MIN_TEAMS + i);

function Choice<T extends string | number>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (value: T) => void; label: string }) {
  return (
    <fieldset className="m-0 mb-4 border-0 p-0">
      <legend className="mb-2 text-label">{label}</legend>
      <div className="flex flex-wrap gap-1">
        {options.map(([optionValue, text]) => (
          <button
            key={String(optionValue)}
            type="button"
            aria-pressed={optionValue === value}
            onClick={() => onChange(optionValue)}
            className={cx('frame press focus-ring m-[2px_2px_6px] h-10 cursor-pointer border-0 px-4 text-label', optionValue === value ? 'bg-sky text-on-sky' : 'bg-paper-200 text-ink')}
          >
            {text}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** HostCreate (basic): teams with name + avatar, board, guiding stars. Question upload, pack choice and timings come later. */
export function Setup({ session }: { session: HostSession }) {
  const [teamCount, setTeamCount] = useState(4);
  const [boardLength, setBoardLength] = useState<BoardLength>(suggestedSetup(4).boardLength);
  const [diceType, setDiceType] = useState<DiceType>('d6');
  const [profiles, setProfiles] = useState<TeamProfile[]>(() => PACK.teamPresets.map((preset) => ({ name: preset.name, avatarKey: preset.tokenKey })));
  const [editing, setEditing] = useState<number | null>(null);
  const shown = profiles.slice(0, teamCount);
  const namesOk = shown.every((profile) => profile.name.trim());

  const pickTeams = (count: number) => {
    setTeamCount(count);
    setProfiles((current) => freeDuplicates(current, count));
    if (editing != null && editing >= count) setEditing(null);
    setBoardLength(suggestedSetup(count).boardLength);
  };

  const create = () => {
    const { timeLimitMin } = suggestedSetup(teamCount);
    void session.createRoom({ teamCount, teams: shown, settings: { ...defaultSettings(), boardLength, diceType, timeLimitMin } });
  };

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-title">Tạo phòng mới</h1>
      <Panel title="Thiết lập ván" icon="flag">
        <Choice label="Số đoàn" value={teamCount} onChange={pickTeams} options={TEAM_COUNTS.map((count) => [count, String(count)])} />
        <div className="mb-4 grid gap-2">
          {shown.map((profile, i) => (
            <div key={i} className="frame bg-paper-100 p-2 [--drop:0px]">
              <div className="flex items-center gap-3">
                <TeamToken team={(i + 1) as TeamNumber} avatar={avatarOf(profile.avatarKey)} name={profile.name} />
                <span className={cx('flex-1 text-body font-semibold', !profile.name.trim() && 'text-berry-ink')}>{profile.name.trim() || 'Chưa có tên'}</span>
                <Button onClick={() => setEditing(editing === i ? null : i)}>{editing === i ? 'Xong' : 'Sửa'}</Button>
              </div>
              {editing === i ? (
                <TeamProfileEditor
                  team={(i + 1) as TeamNumber}
                  value={profile}
                  library={PACK.avatarLibrary}
                  taken={new Set(shown.filter((_, j) => j !== i).map((other) => other.avatarKey))}
                  onChange={(next) => setProfiles((current) => current.map((candidate, j) => (j === i ? next : candidate)))}
                />
              ) : null}
            </div>
          ))}
        </div>
        <Choice label="Đường đi" value={boardLength} onChange={setBoardLength} options={BOARD_LENGTHS.map((length) => [length, `${length} ô`])} />
        <Choice label="Ngôi sao dẫn lối" value={diceType} onChange={setDiceType} options={[['d6', '6 sao'], ['d4', '4 sao']]} />
        {session.error ? <p className="text-label text-berry-ink">{session.error}</p> : null}
        <Button variant="primary" size="lg" icon="star" block disabled={session.busy || !namesOk} onClick={create}>
          {session.busy ? 'Đang tạo...' : 'Tạo phòng'}
        </Button>
      </Panel>
      {session.lastCode ? (
        <p className="text-label">
          Phòng gần nhất: <a href={`#host=${session.lastCode}`} className="text-sky">{session.lastCode}</a>
        </p>
      ) : null}
      <p className="text-caption text-ink-muted">Chế độ: {transport.modeLabel}</p>
    </main>
  );
}
