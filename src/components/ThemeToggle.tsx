import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../lib/theme';
import { Segmented } from './ui';

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <Segmented label="Theme" value={theme} onChange={setTheme}
      options={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'system', label: 'System', icon: Monitor }, { value: 'dark', label: 'Dark', icon: Moon }]} />
  );
}
