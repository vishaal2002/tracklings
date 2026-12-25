import { useCallback, useEffect, useState } from 'react';
import type { KitId, KitStates, Status } from '../src/core/types';
import { sample } from './samples';

/** Sample data for one kit that answers to everything a person can do on its card. */
export function usePlay(kit: KitId, p: number, status: Status = 'live') {
  const [state, setState] = useState<KitStates[KitId]>(() => ({ ...sample(kit, p), status }));
  useEffect(() => { setState({ ...sample(kit, p), status }); }, [kit, p, status]);
  const onAddTime = useCallback((min: number) => setState((s) => ('endsAt' in s ? { ...s, endsAt: s.endsAt + min * 60000 } : s)), []);
  const onSetTarget = useCallback((target: number) => setState((s) => ('percent' in s ? { ...s, target } : s)), []);
  const onLog = useCallback((n: number) => setState((s) => ('ml' in s ? { ...s, ml: Math.min(s.goalMl, s.ml + n) } : 'taken' in s ? { ...s, taken: Math.min(s.doses, s.taken + 1), next: ['9 AM', '2 PM', '8 PM'][s.taken + 1], due: false } : s)), []);
  return { state, setState, on: { onAddTime, onSetTarget, onLog } };
}
