import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemePreference } from '@/hooks/useTheme';
import { Button } from './ui/Button';

const next: Record<ThemePreference, ThemePreference> = {
  light: 'dark',
  dark: 'system',
  system: 'light',
};
const icons = { light: Sun, dark: Moon, system: Monitor };

export function ThemeToggle() {
  const { preference, setPreference } = useTheme();
  const Icon = icons[preference];
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setPreference(next[preference])}
      aria-label={`Theme: ${preference}. Switch to ${next[preference]}`}
      title={`Theme: ${preference}`}
    >
      <Icon className="h-4 w-4" />
    </Button>
  );
}
