import { ChangeEvent } from 'react';
import { cx, Icon } from './Icon';

export interface PackDropProps {
  state?: 'empty' | 'ready' | 'error';
  fileName?: string;
  title?: string;
  message?: string;
  accept?: string;
  onFile?: (e: ChangeEvent<HTMLInputElement>) => void;
}

export function PackDrop({ state = 'empty', fileName, title, message, accept = '.json,.csv', onFile }: PackDropProps) {
  const heading = state === 'ready' ? fileName : title ?? 'Thả file pack vào đây';
  const subtitle = message ?? (state === 'ready' ? 'Sẵn sàng' : 'JSON hoặc CSV theo mẫu · hoặc bấm để chọn file');
  return (
    <label
      className={cx(
        'dashed-frame relative flex min-h-37 cursor-pointer flex-col items-center justify-center gap-2 p-6 text-center text-ink',
        'focus-within:outline-3 focus-within:outline-offset-4 focus-within:outline-sky',
        state === 'ready' ? 'bg-grass-soft' : state === 'error' ? 'bg-berry-soft' : 'bg-paper-050 hover:bg-sky-soft',
      )}
    >
      <input type="file" accept={accept} onChange={onFile} className="absolute inset-0 cursor-pointer opacity-0" />
      <Icon
        name={state === 'ready' ? 'check' : state === 'error' ? 'cross' : 'upload'}
        size={32}
        className={state === 'ready' ? 'text-grass-ink' : state === 'error' ? 'text-berry-ink' : undefined}
      />
      <span className="text-[16px] leading-6 font-bold">{heading}</span>
      <span className="text-caption text-ink-muted">{subtitle}</span>
    </label>
  );
}
