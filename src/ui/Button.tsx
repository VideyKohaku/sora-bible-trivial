import { ButtonHTMLAttributes } from 'react';
import { cx, Icon, IconName } from './Icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'lead' | 'danger';
  /** hero: the phone's 240px square Dẫn lối button (artboard PhoneLead), icon above the label. */
  size?: 'md' | 'lg' | 'hero';
  icon?: IconName;
  block?: boolean;
}

const SIZE = {
  md: 'h-10 gap-2 px-4 text-label',
  lg: 'h-14 gap-2 px-6 text-body-lg font-semibold',
  hero: 'h-60 w-60 flex-col gap-3 text-[32px] leading-10 font-bold [--drop:10px]',
};
const ICON_SIZE = { md: 16, lg: 24, hero: 64 };

const VARIANT = {
  primary: 'bg-grass text-on-grass',
  secondary: 'bg-paper-200 text-ink',
  danger: 'bg-berry text-on-berry',
  lead: 'bg-sun text-pixel-ink',
};

export function Button({ variant = 'secondary', size = 'md', icon, block, className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      {...rest}
      className={cx(
        'frame press focus-ring m-[2px_2px_6px] inline-flex cursor-pointer items-center justify-center border-0',
        SIZE[size],
        VARIANT[variant],
        block && 'flex w-[calc(100%-4px)]',
        'hover:enabled:brightness-106',
        'disabled:translate-y-1 disabled:cursor-not-allowed disabled:bg-paper-050 disabled:text-ink-muted disabled:[--drop:0px] disabled:[--frame:var(--ink-muted)]',
        className,
      )}
    >
      {icon ? <Icon name={icon} size={ICON_SIZE[size]} /> : null}
      <span>{children}</span>
    </button>
  );
}
