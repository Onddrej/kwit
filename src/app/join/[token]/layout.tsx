import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pozvánka do skupiny · Kwit",
  description: "Otvor odkaz a pridaj sa do skupiny, kde sa zdieľajú výdavky.",
  openGraph: { title: "Pozvánka do skupiny v Kwit", description: "Otvor odkaz a pridaj sa do skupiny, kde sa zdieľajú výdavky." },
};

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return children;
}
