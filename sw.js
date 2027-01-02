// The service worker: saved books and the pages that were read last open without internet.
// scripts/offline.mjs writes it to dist/sw.js and fills in VERSION and FILES.
const VERSION = "2be1f65dae45", FILES = ["/","/_astro/Base.Bju1qru6.css","/_astro/Base.astro_astro_type_script_index_0_lang.BBaPH89i.js","/_astro/DailyQuotes.astro_astro_type_script_index_0_lang.DSnpfWoZ.js","/_astro/Eslatma.astro_astro_type_script_index_0_lang.DrOa98gX.js","/_astro/Find.astro_astro_type_script_index_0_lang.EwIraDFZ.js","/_astro/Korildi.astro_astro_type_script_index_0_lang.D-P7qG8z.js","/_astro/Oqilgan.astro_astro_type_script_index_0_lang.DQddNSbU.js","/_astro/Shelf.astro_astro_type_script_index_0_lang.BHagUxC1.js","/_astro/Yol.astro_astro_type_script_index_0_lang.Bs7k8M_Q.js","/_astro/_n_.C1rmSxts.css","/_astro/_n_.astro_astro_type_script_index_0_lang.BtOPiEpY.js","/_astro/amiri-arabic-400-normal.D0NIBXga.woff2","/_astro/brygada-1918-cyrillic-ext-wght-normal.ClhHHFDr.woff2","/_astro/brygada-1918-cyrillic-wght-normal.gaz9uBPQ.woff2","/_astro/brygada-1918-latin-wght-normal.lR-qu--i.woff2","/_astro/eslatma.B9RKdltW.js","/_astro/ilova.Cjz6sL-L.js","/_astro/index.CAbRdiMI.css","/_astro/index.GKzoX31p.css","/_astro/index.astro_astro_type_script_index_0_lang.U_XPNgff.js","/_astro/kitoblarim.astro_astro_type_script_index_0_lang.DHGFdisl.js","/_astro/mualliflar.astro_astro_type_script_index_0_lang.DGj1oN8d.js","/_astro/normalize.D795awrk.js","/_astro/oflayn.B0Uzbkvb.js","/_astro/onest-cyrillic-ext-wght-normal.DOFToQv1.woff2","/_astro/onest-cyrillic-wght-normal.DayYxulF.woff2","/_astro/onest-latin-wght-normal.Dun_Rd-l.woff2","/_astro/oqilgan.CIFJQ7sB.js","/_astro/qidiruv.astro_astro_type_script_index_0_lang.D60Gi5CU.js","/_astro/rasm.BJ6SAdq-.js","/_astro/reja.DUHpsqIB.js","/_astro/savol.BextIYsE.js","/_astro/savollar.astro_astro_type_script_index_0_lang.BpnJjym8.js","/_astro/source-serif-4-cyrillic-ext-wght-normal.DHTKMUil.woff2","/_astro/source-serif-4-cyrillic-wght-normal.B1g8a0vD.woff2","/_astro/source-serif-4-latin-wght-normal.DMe4EKeb.woff2","/_astro/xotira.DaYsgFfc.js","/_astro/yol.astro_astro_type_script_index_0_lang.D4U3vJ58.js","/favicon.png","/kitoblarim/","/logo.svg","/oflayn/"];
const SHELL = `qobiq-${VERSION}`;
/** Books saved by the reader (src/lib/oflayn.ts), pages that were opened, covers that were seen. */
const BOOKS = "kitoblar", PAGES = "sahifalar", PICTURES = "rasmlar";
const KEEP = { [PAGES]: 80, [PICTURES]: 250 };
/** With a slow connection a page that is here already does not wait longer than this. */
const PATIENCE = 4000;

addEventListener("install", (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "no-cache" })))).then(() => skipWaiting())));
addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith("qobiq-") && name !== SHELL) await caches.delete(name);
  await clients.claim();
})()));

const store = async (name, request, response) => {
  const cache = await caches.open(name);
  await cache.put(request, response);
  const all = await cache.keys();
  for (const old of all.slice(0, Math.max(0, all.length - KEEP[name]))) await cache.delete(old);
};
const find = (request) => caches.match(request, { ignoreSearch: true });

async function page(event) {
  const path = new URL(event.request.url).pathname;
  // By its address and "no-cache": otherwise the browser may answer with the page of ten minutes ago (GitHub: max-age=600).
  const network = fetch(event.request.url, { cache: "no-cache", redirect: event.request.redirect }).then((r) => {
    if (r.ok && !r.redirected) {
      const copy = r.clone();
      event.waitUntil((async () => {
        const books = await caches.open(BOOKS);
        if (await books.match(path)) await books.put(path, copy); else await store(PAGES, path, copy);
      })());
    }
    return r;
  });
  event.waitUntil(network.catch(() => {}));
  const here = await find(path);
  const slow = here && new Promise((done) => setTimeout(done, PATIENCE, here));
  try { return await (slow ? Promise.race([network, slow]) : network); }
  catch (error) {
    if (here) return here;
    if (event.request.mode === "navigate") return (await find("/oflayn/")) ?? Response.error();
    throw error;
  }
}

/** Styles, scripts and fonts have a hash in their name. A page saved long ago may ask for an older one: the present one does as well. */
async function asset(event) {
  const here = await find(event.request);
  if (here) return here;
  try { return await fetch(event.request); }
  catch (error) {
    const stem = (url) => new URL(url).pathname.replace(/\.[\w-]+\.(\w+)$/, ".$1");
    const cache = await caches.open(SHELL);
    const like = (await cache.keys()).find((k) => stem(k.url) === stem(event.request.url));
    if (like) return cache.match(like);
    throw error;
  }
}

async function picture(event) {
  const here = await find(event.request);
  if (here) return here;
  try {
    const r = await fetch(event.request);
    if (r.ok) event.waitUntil(store(PICTURES, event.request, r.clone()));
    return r;
  } catch (error) {
    const small = await find(event.request.url.replace("-720.webp", "-320.webp"));
    if (small) return small;
    throw error;
  }
}

addEventListener("fetch", (e) => {
  const { method, url, mode } = e.request, { origin, pathname } = new URL(url);
  if (method !== "GET" || origin !== location.origin) return;
  if (pathname.startsWith("/_astro/")) e.respondWith(asset(e));
  else if (/^\/(covers|arabcha)\/|^\/[\w-]+\.(png|svg)$/.test(pathname)) e.respondWith(picture(e));
  else if (mode === "navigate" ? !/\.\w+$/.test(pathname) : pathname.endsWith("/")) e.respondWith(page(e));
});
