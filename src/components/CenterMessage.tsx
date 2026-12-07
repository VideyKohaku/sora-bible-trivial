import { ReactNode } from 'react';
import { Panel } from '../ui';

export function CenterMessage({ title, tone = 'plain', children }: { title: string; tone?: 'plain' | 'berry'; children?: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <Panel title={title} tone={tone} icon={tone === 'berry' ? 'alert' : 'clock'} className="w-full max-w-md">
        {children}
      </Panel>
    </div>
  );
}
