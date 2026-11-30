import { useCallback, useEffect, useState } from 'react';

// { status: 'idle' | 'loading' | 'ready' | 'error', data, error, reload }
// Pass fn = null to stay idle (e.g. no profile selected yet).
export function useApi(fn, deps) {
  const [state, setState] = useState({ status: fn ? 'loading' : 'idle' });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn ?? (() => null), deps);
  const enabled = !!fn;

  const reload = useCallback(() => {
    if (!enabled) {
      setState({ status: 'idle' });
      return undefined;
    }
    let live = true;
    setState((s) => ({ status: 'loading', data: s.data }));
    run()
      .then((data) => live && setState({ status: 'ready', data }))
      .catch((error) => live && setState({ status: 'error', error }));
    return () => {
      live = false;
    };
  }, [run, enabled]);

  useEffect(reload, [reload]);
  return { ...state, reload };
}

// True once `active` has stayed true for `ms`. Used to explain Render cold starts.
export function useSlow(active, ms = 4000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      setSlow(false);
      return undefined;
    }
    const t = setTimeout(() => setSlow(true), ms);
    return () => clearTimeout(t);
  }, [active, ms]);
  return slow;
}
