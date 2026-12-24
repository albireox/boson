import { useEffect, useRef } from 'react';
import { pointingKeywords, type Keyword } from 'main/tron/types';
import { useEventListener, useKeywords } from 'renderer/hooks';

export default function usePointingKeywords() {
  // Subscribe passively. The live run explicitly requests a fresh instrument report.
  const keywords = useKeywords(pointingKeywords, false);
  const latest = useRef(keywords);
  const probes = useRef(new Map<number, Keyword>());

  useEffect(() => {
    latest.current = keywords;
  }, [keywords]);

  // One GProbeInfo event per probe can arrive within a single React render.
  useEventListener('tron-keywords', (name: string, keyword: Keyword) => {
    if (name !== 'tcc.GProbeInfo') return;
    const [number] = keyword.values;
    if (!keyword.isCurrent || number === 1) probes.current.clear();
    if (keyword.isCurrent && typeof number === 'number') {
      probes.current.set(number, keyword);
    }
  });

  return {
    value(name: 'PtErrProbe' | 'InstPos'): unknown {
      const key = latest.current[`tcc.${name}`];
      return key?.isCurrent ? key.values[0] : undefined;
    },
    probe(number: number): unknown[] | undefined {
      return probes.current.get(number)?.values;
    },
  };
}
