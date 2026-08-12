"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Mode = "beginner" | "trader";

const TraderModeContext = createContext<{ mode: Mode; toggle: () => void }>({
  mode: "beginner",
  toggle: () => {},
});

const STORAGE_KEY = "vega-line-mode";

export function TraderModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("beginner");

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "trader" || stored === "beginner") setMode(stored);
  }, []);

  function toggle() {
    setMode((prev) => {
      const next = prev === "beginner" ? "trader" : "beginner";
      window.localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }

  return <TraderModeContext.Provider value={{ mode, toggle }}>{children}</TraderModeContext.Provider>;
}

export function useTraderMode() {
  return useContext(TraderModeContext);
}
