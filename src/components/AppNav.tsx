"use client";

import { usePathname } from "next/navigation";
import { tabFor } from "@/lib/tabs";
import { BottomNav } from "./ui";

/**
 * Spodná lišta pre celú appku. Je v koreňovom layoute, takže pri prepínaní záložiek ostáva na mieste
 * a nevytvára sa znova s každou obrazovkou.
 */
export function AppNav() {
  const tab = tabFor(usePathname());
  return tab ? <BottomNav {...tab} /> : null;
}
