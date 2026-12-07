import { ReactNode } from 'react';
import { cx, Icon, IconName } from './Icon';

export interface PanelProps {
  title?: string;
  icon?: IconName;
  tone?: 'plain' | 'sun' | 'berry' | 'grass';
  className?: string;
  children?: ReactNode;
}

const BODY = { plain: 'bg-paper-200', sun: 'bg-sun-soft', berry: 'bg-berry-soft', grass: 'bg-grass-soft' };
const TITLE = { plain: '', sun: 'bg-sun text-pixel-ink', berry: 'bg-berry text-on-berry', grass: 'bg-grass text-on-grass' };

export function Panel({ title, icon, tone = 'plain', className, children }: PanelProps) {
  return (
    <section className={cx('frame m-[2px_2px_10px] text-ink [--drop:8px]', BODY[tone], className)}>
      {title ? (
        <header className={cx('flex items-center gap-2 border-b-2 border-line px-4 py-3 text-heading', TITLE[tone])}>
          {icon ? <Icon name={icon} size={20} /> : null}
          <span>{title}</span>
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}
