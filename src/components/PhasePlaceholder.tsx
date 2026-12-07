import { Panel } from '../ui';

/** Stand-in for a screen not built yet; names the artboard to draw from (design-handoff/screens.md). */
export function PhasePlaceholder({ artboard, phase }: { artboard: string; phase: string }) {
  return (
    <Panel title={artboard} icon="clock" className="mx-auto max-w-md">
      <p className="m-0 text-body">
        Phase <code>{phase}</code>: màn này sẽ được dựng theo artboard <b>{artboard}</b>.
      </p>
    </Panel>
  );
}
