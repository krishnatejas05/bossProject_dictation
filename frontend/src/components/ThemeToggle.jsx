import { Sun, Moon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export default function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    // avoid hydration flash
    return (
      <button
        aria-label="Toggle theme"
        data-testid="theme-toggle"
        className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#E2E8F0]"
      >
        <Sun className="h-4 w-4" />
      </button>
    );
  }
  const active = theme === "system" ? resolvedTheme : theme;
  const isDark = active === "dark";
  return (
    <button
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Light mode" : "Dark mode"}
      data-testid="theme-toggle"
      className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-[#E4E4E7] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#E2E8F0] hover:bg-[#F4F4F5] dark:hover:bg-[#1F2937] transition-colors"
    >
      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
