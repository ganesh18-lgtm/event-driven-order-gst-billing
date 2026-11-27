import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
    >
      <span
        className={`flex h-5 w-9 items-center rounded-full p-0.5 transition-colors ${
          isDark ? 'bg-indigo-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full bg-white text-slate-800 shadow transition-transform ${
            isDark ? 'translate-x-4' : 'translate-x-0'
          }`}
        >
          {isDark ? <Moon className="h-2.5 w-2.5 text-indigo-600" /> : <Sun className="h-2.5 w-2.5 text-amber-500" />}
        </span>
      </span>
      <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
    </button>
  );
}
