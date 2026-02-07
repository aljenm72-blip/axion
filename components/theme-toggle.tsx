"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [mounted, setMounted] = useState(false);
  const { theme, setTheme } = useTheme();

  // useEffect only runs on the client, so now we can safely show the UI
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        className="rounded-lg border border-input bg-background px-3 py-2"
        aria-label="Toggle theme"
      >
        <span className="sr-only">Loading theme...</span>
      </button>
    );
  }

  return (
    <button
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      className="rounded-lg border border-input bg-background px-3 py-2 transition-colors hover:bg-foreground/5"
      aria-label="Toggle theme"
    >
      {theme === "dark" ? (
        <span>☀️</span>
      ) : (
        <span>🌙</span>
      )}
    </button>
  );
}

