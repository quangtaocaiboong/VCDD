"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type ViewMode = "simple" | "expert";
const Ctx = createContext<{ mode: ViewMode; setMode: (m: ViewMode) => void }>({ mode: "simple", setMode: () => {} });

/** Chế độ xem: "Dễ hiểu" cho người không chuyên, "Chuyên gia" cho người có chuyên môn */
export function ViewModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ViewMode>("simple");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("vcdd-view-mode");
      if (saved === "expert" || saved === "simple") setModeState(saved);
    } catch {}
  }, []);
  const setMode = (m: ViewMode) => {
    setModeState(m);
    try {
      localStorage.setItem("vcdd-view-mode", m);
    } catch {}
  };
  return <Ctx.Provider value={{ mode, setMode }}>{children}</Ctx.Provider>;
}

export const useViewMode = () => useContext(Ctx);

export function ViewModeToggle() {
  const { mode, setMode } = useViewMode();
  return (
    <div className="inline-flex border bg-muted p-0.5 font-mono text-[11px] uppercase tracking-wider">
      {(
        [
          ["simple", "Dễ hiểu"],
          ["expert", "Chuyên gia"],
        ] as const
      ).map(([m, label]) => (
        <button
          key={m}
          onClick={() => setMode(m)}
          className={
            "px-3 py-1.5 transition-colors " +
            (mode === m ? "bg-background text-foreground shadow-[inset_0_0_0_1px_var(--border)]" : "text-muted-foreground")
          }
        >
          {label}
        </button>
      ))}
    </div>
  );
}
