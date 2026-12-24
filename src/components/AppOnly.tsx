"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isLanding } from "@/lib/landing";

/** Časti koreňového layoutu, ktoré patria appke (synchronizácia, ukážka). Na produktovej stránke sa nespúšťajú. */
export function AppOnly({ children }: { children: ReactNode }) {
  return isLanding(usePathname()) ? null : children;
}
