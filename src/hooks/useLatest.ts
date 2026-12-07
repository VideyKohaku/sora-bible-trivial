import { useRef } from 'react';

/** Ref that always holds the latest value, for realtime callbacks that must not read a stale closure. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  ref.current = value;
  return ref;
}
