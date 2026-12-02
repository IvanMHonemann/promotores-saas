/* GondUp service worker — modo offline.
 * No build, o plugin "pwa-precache" (vite.config.ts) troca __BUILD_ID__ e a lista PRECACHE pelos arquivos do build,
 * então TODAS as telas (inclusive as carregadas sob demanda) abrem sem internet depois do primeiro acesso.
 * Atualização segura: a versão nova fica esperando até o usuário tocar em "Recarregar" (mensagem SKIP_WAITING).
 */
const BUILD_ID = "1f7c7dcf3762";
const PRECACHE = ["/apple-touch-icon.png","/assets/AdminUsersPage-gS5cQcT1.js","/assets/AuditPage-EOhkb4QA.js","/assets/AuthShell-BGlpwP6A.js","/assets/BrandLogo-Dqq0mLf4.js","/assets/CheckInOutPage-QJcGfq-Q.js","/assets/Combination-b7ncg0VU.js","/assets/CompanyAnnouncementsPage-CbP4Mw8g.js","/assets/CompanyModulesPage-D0oevhOp.js","/assets/CompanyRegistryPage-n6YWlX1Q.js","/assets/DashboardLayout-DxC9Qb7k.js","/assets/ForgotPasswordPage-C1A9FsyK.js","/assets/KaTeX_AMS-Regular-BQhdFMY1.woff2","/assets/KaTeX_Caligraphic-Bold-Dq_IR9rO.woff2","/assets/KaTeX_Caligraphic-Regular-Di6jR-x-.woff2","/assets/KaTeX_Fraktur-Bold-CL6g_b3V.woff2","/assets/KaTeX_Fraktur-Regular-CTYiF6lA.woff2","/assets/KaTeX_Main-Bold-Cx986IdX.woff2","/assets/KaTeX_Main-BoldItalic-DxDJ3AOS.woff2","/assets/KaTeX_Main-Italic-NWA7e6Wa.woff2","/assets/KaTeX_Main-Regular-B22Nviop.woff2","/assets/KaTeX_Math-BoldItalic-CZnvNsCZ.woff2","/assets/KaTeX_Math-Italic-t53AETM-.woff2","/assets/KaTeX_SansSerif-Bold-D1sUS0GD.woff2","/assets/KaTeX_SansSerif-Italic-C3H0VqGB.woff2","/assets/KaTeX_SansSerif-Regular-DDBCnlJ7.woff2","/assets/KaTeX_Script-Regular-D3wIWfF6.woff2","/assets/KaTeX_Size1-Regular-mCD8mA8B.woff2","/assets/KaTeX_Size2-Regular-Dy4dx90m.woff2","/assets/KaTeX_Size4-Regular-Dl5lxZxV.woff2","/assets/KaTeX_Typewriter-Regular-CO6r4hn1.woff2","/assets/LandingPage-CpQxJvfJ.js","/assets/LegalPage-CUumtyQ7.js","/assets/LgpdPage-CLE8Okhs.js","/assets/LoginPage-YY3dmrvJ.js","/assets/MemberRegistryFields-CfPshX6B.js","/assets/MyAccountPage-DfeoTQW9.js","/assets/MyDataPage-BmD2-Qy_.js","/assets/MyMirrorPage-DXfwk6Bz.js","/assets/MyReceiptsPage-DL1uE1gE.js","/assets/MyVacationsPage-BrFboooz.js","/assets/OperationsDashboard-BNaqQhAf.js","/assets/PasswordInput-Dye13RtA.js","/assets/PaymentReminderBanner-BE85vZI6.js","/assets/PaymentRequiredPage-B0UPLx9U.js","/assets/PlatformAnnouncementsPage-DWnSHZei.js","/assets/PlatformAuditPage-Dq2iRP6p.js","/assets/PlatformCheckInOutTestPage-hEPy4zyJ.js","/assets/PlatformCompaniesPage-D73wCF34.js","/assets/PlatformDashboard-CMGjZCbW.js","/assets/PlatformDashboard-CyAuISp2.css","/assets/PlatformPontoLegalPage-B9OibVmA.js","/assets/PlatformUsersPage-BsPZxMgO.js","/assets/PontoLegalPage-B4rTGIY1.js","/assets/ProductsPage-Ckzct9OS.js","/assets/PromoterClockPage-CiPseZsx.js","/assets/PromoterDashboard-ZlppZui5.js","/assets/PtBrDateFields-COQS8Nca.js","/assets/PunchPanel-DynR60Mb.js","/assets/ResetPasswordPage-BleD9bNw.js","/assets/StoreForm-vaLxR_gU.js","/assets/StoreGalleryPage-BrRWqlm-.js","/assets/StoresPage-BUABHd0O.js","/assets/TeamTimeBankPage-BqzvKi8i.js","/assets/TimeHmField-ByDNQOqT.js","/assets/TimesheetArchivePage-CfF6FYcJ.js","/assets/TimesheetMirrorPage-BflSPmvk.js","/assets/TimesheetPage-CBNgFZyp.js","/assets/TrashPage-0gGJAb_X.js","/assets/VacationLockPage-CzeyocuV.js","/assets/VacationsPage-Dfn3cE1e.js","/assets/VisitCheckIn-tgStNtn1.js","/assets/activity-DOEemBuX.js","/assets/badge-k8AnIu0O.js","/assets/ban-DShQuWhE.js","/assets/brDocs-BalaMPXa.js","/assets/chevron-left-Frdv03Yr.js","/assets/chevron-right-EahThbfD.js","/assets/circle-B5GCeaMW.js","/assets/circle-check-pfwvPne6.js","/assets/circle-x-BC32phE1.js","/assets/clipboard-check-CD2wa0_k.js","/assets/clock-OKRzdpxY.js","/assets/correctionGroups-Bp80eTYf.js","/assets/dialog-PQTQGSbS.js","/assets/download-Bv6NGTFI.js","/assets/downloadBase64-BPq_jFoZ.js","/assets/ellipsis-vertical-DrVMEMYx.js","/assets/entitlements-CDKnqEkQ.js","/assets/expiry-DoOy2M6u.js","/assets/file-pen-line-BDcSCi7g.js","/assets/geo-DuUB1ej5.js","/assets/geocode-D67SP1Lf.js","/assets/gondup-promo-poster-BF7wa0TI.webp","/assets/image-BfJJ4tks.js","/assets/imageCompress-BSL8tws6.js","/assets/index-BIPXkZ2_.js","/assets/index-BdQq_4o_.js","/assets/index-DoSlJwgb.js","/assets/index-KrJJpJmx.css","/assets/input-BvcSLcfk.js","/assets/key-round-BUkQtP5y.js","/assets/label-BrznjiwR.js","/assets/labels-CdP9IQ2R.js","/assets/legalAcceptance-BuRmuUcv.js","/assets/lock-keyhole-Dzqr1nMZ.js","/assets/log-in-Dy76SHil.js","/assets/log-out-Cj4B2bMq.js","/assets/message-circle-B3CBXLrV.js","/assets/minus-Baug5D3q.js","/assets/mirrorExport-CoTJa1aD.js","/assets/pause-BpnDi16B.js","/assets/pencil-DyBLgLx_.js","/assets/photoStamp-C6OSH29d.js","/assets/platformCompanyFilters-K79bNcwW.js","/assets/play-CyBI3wMj.js","/assets/plus-CIGoVC0E.js","/assets/printer-BkLZrVWB.js","/assets/products-CNnwoUUS.js","/assets/ptBrDate-DRjpN4Me.js","/assets/registryFields-CdaWh0x4.js","/assets/search-Pnn1nfB7.js","/assets/select-DAXwK3SC.js","/assets/send-JgDnkpXJ.js","/assets/share-2-D5q5jiAJ.js","/assets/shield-check-D4C1JbNQ.js","/assets/store-DdH-DW2j.js","/assets/textarea-CJdnxbzi.js","/assets/timesheetMirror-B5j5iKwU.js","/assets/tree-palm-DAMEf_U5.js","/assets/trending-up-B5F0tJMA.js","/assets/undoTrash-DMLyAs6E.js","/assets/useComposition-DxgEXtVF.js","/assets/useOfflineQuery-CCguc5bJ.js","/assets/user-Dc74II1R.js","/assets/user-plus-DNHeHQ7u.js","/assets/users-B2gXAS4W.js","/assets/zip-B7OiRlKX.js","/favicon.png","/gondup-icon.png","/gondup-lockup.png","/gondup-logo-sm.png","/gondup-logo.png","/gondup-logo.svg","/icon-192.png","/icon-512.png","/icon-maskable-512.png","/manifest.json","/promotores-icon.svg","/robots.txt","/sitemap.xml"];
const SHELL_CACHE = "gondup-shell-" + BUILD_ID;
const RUNTIME_CACHE = "gondup-runtime-v1";
const NAV_TIMEOUT_MS = 4000;

const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GondUp</title></head><body style="margin:0;background:#07111f;color:#fff;font-family:system-ui;display:flex;min-height:100vh;align-items:center;justify-content:center;text-align:center;padding:24px"><div><p style="font-size:18px;margin:0 0 8px">Sem internet e o app ainda não foi salvo neste aparelho.</p><p style="color:#94a3b8;margin:0 0 16px">Abra o GondUp uma vez com internet para usar offline.</p><button onclick="location.reload()" style="background:#5eead4;color:#042f2e;border:0;border-radius:10px;padding:12px 18px;font-weight:700">Tentar de novo</button></div></body></html>`;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // Uma falha isolada (ex.: imagem grande) não impede a instalação.
    // Arquivos de /assets/ têm o hash do conteúdo no nome (nunca mudam): se a versão anterior já os salvou,
    // reaproveita a cópia em vez de baixar tudo de novo a cada atualização (só os arquivos novos vão à rede).
    await Promise.allSettled(["/", ...PRECACHE].map(async (url) => {
      if (url.startsWith("/assets/")) {
        const saved = await caches.match(url);
        if (saved && saved.ok) return cache.put(url, saved);
      }
      return cache.add(new Request(url, { cache: "reload" }));
    }));
    // Primeira instalação (nenhuma versão ativa): assume já. Atualização: espera o usuário aceitar.
    if (!self.registration.active) await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data && event.data.type === "GET_VERSION" && event.ports && event.ports[0]) event.ports[0].postMessage({ buildId: BUILD_ID });
});

async function putRuntime(request, response) {
  try { const cache = await caches.open(RUNTIME_CACHE); await cache.put(request, response); } catch (e) { /* sem espaço */ }
}

function timeout(ms) { return new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)); }

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api")) return;
  if (url.pathname === "/reset" || url.pathname === "/clean" || url.pathname === "/limpar.html") return;

  // Navegação (qualquer rota do app): rede primeiro com limite de tempo; sem rede, a tela salva.
  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await Promise.race([fetch(request, { cache: "no-store" }), timeout(NAV_TIMEOUT_MS)]);
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(SHELL_CACHE).then((c) => c.put("/", copy)).catch(() => undefined);
          return response;
        }
        throw new Error("bad navigation response");
      } catch (e) {
        const shell = (await caches.match("/", { cacheName: SHELL_CACHE })) || (await caches.match("/"));
        return shell || new Response(OFFLINE_HTML, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }

  // Arquivos com hash (/assets/*): imutáveis, cache primeiro.
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response && response.ok) putRuntime(request, response.clone());
        return response;
      } catch (e) {
        return new Response("", { status: 503 });
      }
    })());
    return;
  }

  // Demais arquivos estáticos (ícones, manifest, logos): usa o salvo e atualiza em segundo plano.
  if (/\.(png|svg|ico|webp|jpg|jpeg|json|woff2?|css|js)$/.test(url.pathname) && url.pathname !== "/sw.js") {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      const network = fetch(request).then((response) => {
        if (response && response.ok) putRuntime(request, response.clone());
        return response;
      }).catch(() => undefined);
      return cached || (await network) || new Response("", { status: 503 });
    })());
  }
});
