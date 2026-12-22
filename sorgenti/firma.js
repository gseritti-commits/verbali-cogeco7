"use strict";
/* Finestra per firmare con il dito. chiediFirma(titolo) restituisce { tratti, w, h } oppure null.
   immagineFirma(firma) la trasforma in immagine per la pagina e per i documenti. */
window.chiediFirma = (() => {
  const d = document.querySelector("#firma"), foglio = document.querySelector("#firma-foglio"), nota = document.querySelector("#firma-nota");
  const c = foglio.getContext("2d");
  let tratti = [], attivo = null, largo = 0, fine = null;  // tratti: elenchi di punti [x, y] in pixel del foglio

  function disegna(ctx, lista, spessore) {
    ctx.strokeStyle = ctx.fillStyle = "#10233f";
    ctx.lineWidth = spessore;
    ctx.lineCap = ctx.lineJoin = "round";
    for (const t of lista) {
      ctx.beginPath();
      if (t.length === 1) { ctx.arc(t[0][0], t[0][1], spessore / 2, 0, 7); ctx.fill(); continue; }
      ctx.moveTo(...t[0]);
      for (let i = 1; i < t.length - 1; i++) ctx.quadraticCurveTo(...t[i], (t[i][0] + t[i + 1][0]) / 2, (t[i][1] + t[i + 1][1]) / 2);
      ctx.lineTo(...t.at(-1));
      ctx.stroke();
    }
  }
  const ridisegna = () => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, foglio.width, foglio.height);
    const s = devicePixelRatio || 1;
    c.setTransform(s, 0, 0, s, 0, 0);
    disegna(c, tratti, 2.6);
  };
  /** Girando il telefono la firma già scritta resta, adattata al nuovo foglio. */
  const misura = () => {
    const w = foglio.clientWidth, h = foglio.clientHeight, s = devicePixelRatio || 1;
    if (!w || !h) return;
    if (largo && w !== largo) tratti = tratti.map((t) => t.map(([x, y]) => [x * w / largo, y * w / largo]));
    largo = w;
    foglio.width = Math.round(w * s);
    foglio.height = Math.round(h * s);
    ridisegna();
  };
  const punto = (e) => { const q = foglio.getBoundingClientRect(); return [e.clientX - q.left - foglio.clientLeft, e.clientY - q.top - foglio.clientTop]; };

  foglio.addEventListener("pointerdown", (e) => {
    if (attivo !== null || e.button > 0) return;  // il palmo appoggiato non conta
    e.preventDefault();
    attivo = e.pointerId;
    try { foglio.setPointerCapture(attivo); } catch { /* si firma lo stesso */ }
    tratti.push([punto(e)]);
    nota.textContent = "";
    ridisegna();
  });
  foglio.addEventListener("pointermove", (e) => {
    if (e.pointerId !== attivo) return;
    const altri = e.getCoalescedEvents?.() ?? [];
    for (const x of altri.length ? altri : [e]) tratti.at(-1).push(punto(x));
    ridisegna();
  });
  const alza = (e) => { if (e.pointerId === attivo) attivo = null; };
  for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) foglio.addEventListener(n, alza);
  foglio.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });  // la pagina non scorre mentre si firma
  new ResizeObserver(misura).observe(foglio);

  /** Ritaglia la firma e ne tiene solo i tratti: pochi KB, così in un verbale ci stanno le firme di tutti. */
  function raccolta() {
    const p = tratti.flat(), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const estremo = (f, l) => l.reduce((a, b) => f(a, b));
    const x0 = estremo(Math.min, xs), y0 = estremo(Math.min, ys), w = estremo(Math.max, xs) - x0, h = estremo(Math.max, ys) - y0;
    if (Math.max(w, h) < 30) return null;
    const bordo = 5, s = Math.min(600 / (w + 2 * bordo), 220 / (h + 2 * bordo), 2);
    const scala = ([x, y]) => [Math.max(0, Math.round((x - x0 + bordo) * s)), Math.max(0, Math.round((y - y0 + bordo) * s))];
    let passo = 2, lista;
    do {  // toglie i punti troppo vicini, che non si vedono
      lista = tratti.slice(0, 300).map((t) => t.map(scala).reduce((l, q, i, tutti) => {
        const u = l.at(-1);
        if (!u || Math.hypot(q[0] - u[0], q[1] - u[1]) >= passo || (i === tutti.length - 1 && (q[0] !== u[0] || q[1] !== u[1]))) l.push(q);
        return l;
      }, []));
      passo *= 1.5;
    } while (lista.flat().length > 900 && passo < 40);
    return { tratti: lista.map((t) => t.map((q) => q.join(",")).join(" ")), w: Math.ceil((w + 2 * bordo) * s), h: Math.ceil((h + 2 * bordo) * s) };
  }
  window.immagineFirma = (f) => {
    if (f.img) return f.img;
    const t = document.createElement("canvas");
    t.width = f.w;
    t.height = f.h;
    disegna(t.getContext("2d"), f.tratti.map((x) => x.split(" ").map((q) => q.split(",").map(Number))), 5);
    return t.toDataURL("image/png");
  };
  const pulisci = () => { tratti = []; attivo = null; ridisegna(); };
  document.querySelector("#firma-cancella").addEventListener("click", () => { pulisci(); nota.textContent = ""; });
  document.querySelector("#firma-chiudi").addEventListener("click", () => d.close());
  document.querySelector("#firma-conferma").addEventListener("click", () => {
    const f = tratti.length ? raccolta() : null;
    if (!f) { nota.textContent = "Scrivi la firma nel riquadro, poi premi Conferma."; return; }
    const ok = fine;
    fine = null;
    d.close();
    ok?.(f);
  });
  d.addEventListener("close", () => { const ok = fine; fine = null; ok?.(null); });

  return (titolo) => new Promise((ok) => {
    fine = ok;
    document.querySelector("#firma-titolo").textContent = titolo;
    nota.textContent = "Se ti serve più spazio, gira il telefono.";
    largo = 0;
    pulisci();
    d.showModal();
    misura();
  });
})();
