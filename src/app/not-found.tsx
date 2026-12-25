"use client";

import Link from "next/link";
import { LogoMark } from "@/components/Logo";
import { S } from "@/lib/i18n";

export default function NotFound() {
  return (
    <main className="screen loadscreen">
      <div className="coinbox" style={{ gap: 14 }}>
        <LogoMark anim="float" tone="green" size={96} />
        <h1 className="h1" style={{ fontSize: "var(--fs-xl)" }}>{S.notFound.title}</h1>
        <p className="mu">{S.notFound.text}</p>
        <Link href="/" className="btn">{S.backToGroups}</Link>
      </div>
    </main>
  );
}
