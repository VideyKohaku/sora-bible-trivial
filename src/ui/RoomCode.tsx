export interface RoomCodeProps {
  code: string;
  label?: string;
  hint?: string;
}

export function RoomCode({ code, label = 'Mã phòng', hint }: RoomCodeProps) {
  const chars = (code || '----').toUpperCase().split('');
  return (
    <div className="frame m-[2px_2px_6px] inline-flex flex-col items-center gap-2 bg-paper-200 px-6 py-4">
      <div className="text-label text-ink-muted">{label}</div>
      <div className="flex gap-2" aria-label={chars.join(' ')}>
        {chars.map((char, i) => (
          <span key={i} className="inline-grid h-15 w-12 place-items-center bg-paper-050 text-[40px] leading-none font-bold text-ink shadow-[inset_0_-4px_0_0_var(--sky)]">
            {char}
          </span>
        ))}
      </div>
      {hint ? <div className="text-caption text-ink-muted">{hint}</div> : null}
    </div>
  );
}
