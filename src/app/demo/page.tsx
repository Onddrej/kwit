"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Loading } from "@/components/ui";
import { seedDemo, useData } from "@/lib/store";

/** Testovacie prostredie: načíta ukážkové skupiny (len v tomto zariadení, nesynchronizujú sa) a otvorí domovskú obrazovku. */
export default function Demo() {
  const data = useData();
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (!data || done.current) return;
    done.current = true;
    if (!data.groups.some((g) => g.name.endsWith("(ukážka)"))) seedDemo();
    router.replace("/");
  }, [data, router]);

  return <Loading />;
}
