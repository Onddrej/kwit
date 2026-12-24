import { countUp } from "@/lib/countUp";

/**
 * Pohyb na produktovej stránke. Značky v HTML:
 *  data-rv      blok počká, kým ho návštevník uvidí, a potom sa prehrá
 *  data-loop    ukážka sa po toľkých ms prehrá znova, kým je na obrazovke
 *  data-kids    pred opakovaním zmizne len obsah ukážky, jej pozadie ostane
 *  data-cnt     číslo sa dopočíta (hodnota = odklad v ms), data-from = odkiaľ
 * Bez skriptu je všetko viditeľné v konečnej podobe. Vráti funkciu, ktorá pohyb ukončí.
 */
export function runMotion(root: HTMLElement): () => void {
  const timers = new Map<Element, number>();
  const inView = new Set<HTMLElement>();
  const texts = new Map<Text, string>();
  const runs = new Map<Text, number>();
  let live = true;

  const count = (el: HTMLElement) => {
    const node = el.firstChild;
    if (!(node instanceof Text)) return;
    const full = texts.get(node) ?? node.data;
    texts.set(node, full);
    const at = countUp(full, Number(el.dataset.from ?? 0));
    if (!at) return;
    const run = (runs.get(node) ?? 0) + 1;
    runs.set(node, run);
    const t0 = performance.now() + Number(el.dataset.cnt);
    const tick = (now: number) => {
      if (!live || runs.get(node) !== run) return;
      const k = Math.min(1, (now - t0) / 1000);
      node.data = at(k);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  /** Zruší animácie v bloku a hneď ich spustí od začiatku. */
  const restart = (el: HTMLElement) => {
    el.classList.add("lp-reset");
    el.classList.remove("lp-wait");
    void el.offsetWidth;
    el.classList.remove("lp-reset");
    if (el.dataset.cnt) count(el);
    el.querySelectorAll<HTMLElement>("[data-cnt]").forEach(count);
  };

  const plan = (el: HTMLElement) => {
    clearTimeout(timers.get(el));
    timers.set(el, window.setTimeout(() => replay(el), Number(el.dataset.loop)));
  };

  const replay = (el: HTMLElement) => {
    if (!live || !inView.has(el)) return;
    if (document.hidden) return plan(el);
    const cover = el.querySelector(".lp-splash");
    const out = cover
      ? [cover.animate([{ visibility: "visible", clipPath: "circle(0% at 50% 88%)" }, { visibility: "visible", clipPath: "circle(120% at 50% 88%)" }], { duration: 480, easing: "cubic-bezier(.4,0,.2,1)" })]
      : (el.dataset.kids ? [...el.children] : [el]).map((n) => n.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-in" }));
    void Promise.allSettled(out.map((a) => a.finished)).then(() => {
      if (!live || !inView.has(el)) return;
      restart(el);
      plan(el);
    });
  };

  const reveal = new IntersectionObserver(
    (list) =>
      list.forEach((e) => {
        if (!e.isIntersecting) return;
        reveal.unobserve(e.target);
        restart(e.target as HTMLElement);
      }),
    { threshold: 0.12 },
  );
  root.querySelectorAll<HTMLElement>("[data-rv]").forEach((el) => {
    // čo je vidieť hneď, to už CSS animuje od prvého vykreslenia; skryť to znova by bliklo
    const r = el.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) return el.querySelectorAll<HTMLElement>("[data-cnt]").forEach(count);
    el.classList.add("lp-wait");
    reveal.observe(el);
  });

  const loops = new IntersectionObserver(
    (list) =>
      list.forEach((e) => {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) {
          inView.add(el);
          plan(el);
        } else {
          inView.delete(el);
          clearTimeout(timers.get(el));
        }
      }),
    { threshold: 0.2 },
  );
  root.querySelectorAll("[data-loop]").forEach((el) => loops.observe(el));

  return () => {
    live = false;
    reveal.disconnect();
    loops.disconnect();
    timers.forEach((id) => clearTimeout(id));
    texts.forEach((full, node) => (node.data = full));
    root.querySelectorAll(".lp-wait").forEach((el) => el.classList.remove("lp-wait"));
  };
}
