import { InputHTMLAttributes } from 'react';
import { cx } from './Icon';

export interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

/** Labelled text input in the pixel frame (artboards HostCreate, PhoneJoin). */
export function TextField({ label, className, ...rest }: TextFieldProps) {
  return (
    <label className="block text-label">
      {label}
      <input
        {...rest}
        className={cx(
          'frame focus-ring m-[2px_2px_6px] block h-12 w-[calc(100%-4px)] border-0 bg-paper-200 px-3 text-body-lg text-ink [--drop:0px]',
          className,
        )}
      />
    </label>
  );
}
