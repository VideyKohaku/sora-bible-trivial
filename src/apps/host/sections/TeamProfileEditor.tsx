import { TEAM_NAME_MAX } from '../../../game/rules';
import { AvatarDef, TeamNumber } from '../../../game/types';
import { cx, TeamToken, TextField } from '../../../ui';

export interface TeamProfile {
  name: string;
  avatarKey: string;
}

/** Team name + avatar picked from the pack library; avatars used by other teams are disabled (GDD 8.3). */
export function TeamProfileEditor({
  team,
  value,
  library,
  taken,
  onChange,
}: {
  team: TeamNumber;
  value: TeamProfile;
  library: AvatarDef[];
  taken: Set<string>;
  onChange: (next: TeamProfile) => void;
}) {
  return (
    <div>
      <TextField label="Tên đoàn" value={value.name} maxLength={TEAM_NAME_MAX} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      <div className="mb-1 text-label">Nhân vật</div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(52px,1fr))] gap-1">
        {library.map((avatar) => {
          const selected = avatar.key === value.avatarKey;
          const used = !selected && taken.has(avatar.key);
          return (
            <button
              key={avatar.key}
              type="button"
              title={used ? `${avatar.name} (đoàn khác đã chọn)` : avatar.name}
              aria-label={avatar.name}
              aria-pressed={selected}
              disabled={used}
              onClick={() => onChange({ ...value, avatarKey: avatar.key })}
              className={cx(
                'focus-ring m-1 grid cursor-pointer place-items-center border-0 bg-transparent p-1 disabled:cursor-not-allowed disabled:opacity-30',
                selected && 'frame-thick [--drop:0px] [--frame:var(--sky)]',
              )}
            >
              <TeamToken team={team} avatar={avatar.src} name={avatar.name} size={40} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
