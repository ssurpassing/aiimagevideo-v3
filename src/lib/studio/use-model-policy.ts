import { useState, useEffect } from 'react';
export function useModelPolicy() {
  const [policy, setPolicy] = useState<{ paused: string[]; promoted: string[] }>({
    paused: [],
    promoted: [],
  });
  useEffect(() => {
    const refresh = () => {
      void fetch('/api/models?policy=1')
        .then((r) => (r.ok ? r.json() : null))
        .then((x) => {
          if (x?.paused && x?.promoted) setPolicy(x);
        })
        .catch(() => {});
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
  return policy;
}
