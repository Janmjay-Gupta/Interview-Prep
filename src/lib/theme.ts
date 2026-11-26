import { useEffect, useState } from 'react';
import { actions, useAppState, type Theme } from './store';

const QUERY = '(prefers-color-scheme: dark)';

export function useTheme() {
  const { theme } = useAppState();
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(QUERY).matches);

  useEffect(() => {
    const mq = window.matchMedia(QUERY);
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const resolved: 'light' | 'dark' = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;
  return { theme, resolved, setTheme: (t: Theme) => actions.setTheme(t) };
}

/** Mount once near the root: keeps the `dark` class on <html> in sync with the resolved theme. */
export function useApplyTheme() {
  const { resolved } = useTheme();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  }, [resolved]);
}
