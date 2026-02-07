"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { headingFont } from "@/lib/fonts";

interface AuthSceneProps {
  title: string;
  children: ReactNode;
}

export function AuthScene({ children, title }: AuthSceneProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#03040a] px-6 py-16 text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-12 top-6 h-80 w-80 rounded-full bg-yellow-400/10 blur-[140px]" />
        <div className="absolute bottom-0 right-0 h-128 w-lg rounded-full bg-emerald-400/10 blur-[220px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_55%)]" />
      </div>
      <div className="relative z-10 w-full max-w-2xl">
        <div className="mb-8 flex flex-col gap-4 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl ">
            <Image src="/BrandLogo.png" alt="CAEXV" width={50} height={50} />
        </div>
          <div>
            <p className="text-xs uppercase tracking-[0.5em] text-white/60">
              Zero Access Registry
            </p>
            <h1
              className={`mt-3 text-4xl font-semibold leading-tight text-white ${headingFont.className}`}
            >
              {title}
            </h1>
          </div>
        </div>
        <div className="rounded-[32px] border border-white/10 bg-white/4 p-10 shadow-[0_35px_120px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
          {children}
        </div>
      </div>
    </div>
  );
}


