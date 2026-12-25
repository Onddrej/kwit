import type { StaticImageData } from "next/image";
import { pick, type Lang } from "@/lib/landing";
import enActivity from "./screens/en/activity.webp";
import enDinner from "./screens/en/dinner.webp";
import enGroup from "./screens/en/group.webp";
import enHome from "./screens/en/home.webp";
import enMine from "./screens/en/mine.webp";
import enNew from "./screens/en/new.webp";
import enTrip from "./screens/en/trip.webp";
import enTrips from "./screens/en/trips.webp";
import enTx from "./screens/en/tx.webp";
import skActivity from "./screens/sk/activity.webp";
import skDinner from "./screens/sk/dinner.webp";
import skGroup from "./screens/sk/group.webp";
import skHome from "./screens/sk/home.webp";
import skMine from "./screens/sk/mine.webp";
import skNew from "./screens/sk/new.webp";
import skTrip from "./screens/sk/trip.webp";
import skTrips from "./screens/sk/trips.webp";
import skTx from "./screens/sk/tx.webp";

type Screen = "activity" | "dinner" | "group" | "home" | "mine" | "new" | "trip" | "trips" | "tx";
/** Snímky skutočnej appky s vymyslenou skupinou, v jazyku stránky. */
const SCREENS: Record<Lang, Record<Screen, StaticImageData>> = {
  en: { activity: enActivity, dinner: enDinner, group: enGroup, home: enHome, mine: enMine, new: enNew, trip: enTrip, trips: enTrips, tx: enTx },
  sk: { activity: skActivity, dinner: skDinner, group: skGroup, home: skHome, mine: skMine, new: skNew, trip: skTrip, trips: skTrips, tx: skTx },
};

/** Stĺpce mobilov: posun zo stredu (násobok šírky mobilu) a tri obrazovky, prostrednú je vidno najviac. */
const COLS: [shift: number, ...Screen[]][] = [
  [0.2, "activity", "tx", "mine"],
  [-0.24, "trips", "dinner", "activity"],
  [0.2, "mine", "group", "tx"],
  [-0.04, "tx", "home", "trips"],
  [0.24, "dinner", "trip", "activity"],
  [-0.24, "activity", "new", "tx"],
  [0.16, "group", "mine", "trips"],
];

/** Šikmá stena mobilov cez celú šírku stránky. */
export function Wall({ lang }: { lang: Lang }) {
  const t = pick(lang);
  return (
    <div className="lp-wall" role="img" aria-label={t("Obrazovky appky Kwit: skupiny, zostatky, delenie bločku, nový výdavok a prehľad výletu", "Kwit app screens: groups, balances, splitting a bill, a new expense and a trip overview")}>
      <div>
        {COLS.map(([shift, ...screens], i) => (
          <div key={i} style={{ "--y": shift } as React.CSSProperties}>
            {screens.map((s) => {
              const { src, width, height } = SCREENS[lang][s];
              // eslint-disable-next-line @next/next/no-img-element -- obrázky sú už zmenšené a v cache natrvalo, next/image tu nič neprinesie
              return <img key={s} src={src} width={width} height={height} alt="" loading="lazy" decoding="async" />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
