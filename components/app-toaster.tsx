"use client";

import { Toaster } from "react-hot-toast";

const baseToastClass =
  "rounded-2xl border border-zinc-800/80 bg-zinc-950/90 px-6 py-4 text-base font-medium leading-relaxed text-zinc-50 shadow-2xl shadow-black/40 backdrop-blur-xl";

export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        className: baseToastClass,
        duration: 4500,
        success: {
          className: `${baseToastClass} border-emerald-500/70 bg-emerald-600/90`,
          iconTheme: {
            primary: "#34d399",
            secondary: "#0f172a",
          },
        },
        error: {
          className: `${baseToastClass} border-rose-500/70 bg-rose-600/90`,
          iconTheme: {
            primary: "#f87171",
            secondary: "#0f172a",
          },
        },
      }}
    />
  );
}


