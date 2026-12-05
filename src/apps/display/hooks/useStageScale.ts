import { useEffect, useState } from 'react';

const fit = (w: number, h: number) => Math.min(window.innerWidth / w, window.innerHeight / h);

/** Scale that fits a w×h logical stage into the viewport, keeping 16:9 (design handoff 3.4). */
export function useStageScale(w = 1280, h = 720): number {
  const [scale, setScale] = useState(() => fit(w, h));
  useEffect(() => {
    const onResize = () => setScale(fit(w, h));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [w, h]);
  return scale;
}
