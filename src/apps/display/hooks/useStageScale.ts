import { useEffect, useState } from 'react';

const fit = (width: number, height: number) => Math.min(window.innerWidth / width, window.innerHeight / height);

/** Scale that fits a width×height logical stage into the viewport, keeping 16:9 (design handoff 3.4). */
export function useStageScale(width = 1280, height = 720): number {
  const [scale, setScale] = useState(() => fit(width, height));
  useEffect(() => {
    const onResize = () => setScale(fit(width, height));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [width, height]);
  return scale;
}
