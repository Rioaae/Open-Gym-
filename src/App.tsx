import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { OpenGymModule } from './modules/opengym/OpenGymModule';

const THEME_KEY = 'opengym_theme_mode';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === 'light') return false;
      if (saved === 'dark') return true;
    } catch {
      // Ignore storage access errors
    }
    return true;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage access errors
    }
  }, [isDark]);

  return (
    <div className="min-h-screen w-full overflow-x-hidden">
      {/* Discrete Theme Switcher Top Bar for Standalone Module Preview */}
      <div className="max-w-7xl mx-auto w-full px-3 pt-3 md:px-6 lg:px-8 flex items-center justify-end">
        <button
          type="button"
          onClick={() => setIsDark((prev) => !prev)}
          aria-label={isDark ? 'Cambiar a modo claro Light Glass' : 'Cambiar a modo oscuro Dark Pro'}
          className="px-3 py-1.5 min-h-[36px] rounded-xl backdrop-blur-xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] hover:border-cyan-500/40 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-sm transition-all cursor-pointer inline-flex items-center gap-1.5 active:scale-95 whitespace-nowrap"
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400" />
              Light Glass
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-cyan-600" />
              Dark Pro
            </>
          )}
        </button>
      </div>

      {/* Exact Platform Module Wrapper */}
      <main className="max-w-7xl mx-auto w-full px-3 pt-2.5 pb-20 md:px-6 md:pt-6 lg:p-8">
        <OpenGymModule />
      </main>
    </div>
  );
}
