/*
 * Logica comune del sito e dell'app Genestore.
 * Configurazione del Messenger, in ordine di priorità: parametri URL (?deploymentId=...&environment=...),
 * impostazioni salvate nel browser dal pannello "Impostazioni demo", valori di config.js scritti da
 * portal/publish_portal.py. Senza deploymentId il sito funziona ma la chat non si carica.
 */
(function () {
  const STORE = "genestore-demo-settings";
  const ENVIRONMENTS = {
    "prod-euw1": "mypurecloud.ie",
    "prod-euc1": "mypurecloud.de",
    "prod-euw2": "euw2.pure.cloud",
    "prod-euc2": "euc2.pure.cloud",
    "prod": "mypurecloud.com",
    "prod-use2": "use2.us-gov-pure.cloud",
    "prod-usw2": "usw2.pure.cloud",
    "prod-cac1": "cac1.pure.cloud",
    "prod-sae1": "sae1.pure.cloud",
    "prod-mec1": "mec1.pure.cloud",
    "prod-aps1": "aps1.pure.cloud",
    "prod-apne1": "mypurecloud.jp",
    "prod-apne2": "apne2.pure.cloud",
    "prod-apse2": "mypurecloud.com.au",
  };
  const published = window.GENESTORE_PUBLISHED || {};
  const defaults = {
    customerName: "Giulia Rossi",
    customerPhone: "+393484210105",
    orderNumber: "GS-2026-48213",
    deploymentId: /^[0-9a-f-]{36}$/.test(published.deploymentId || "") ? published.deploymentId : "",
    environment: ENVIRONMENTS[published.environment] ? published.environment : "prod-euw1",
    offerMode: "journey",
  };

  function readStored() {
    try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; }
  }
  const params = new URLSearchParams(location.search);
  const fromUrl = {};
  ["deploymentId", "environment", "customerName", "customerPhone", "offerMode"].forEach((k) => {
    if (params.get(k)) fromUrl[k] = params.get(k);
  });
  if (Object.keys(fromUrl).length) localStorage.setItem(STORE, JSON.stringify({ ...readStored(), ...fromUrl }));
  const settings = { ...defaults, ...readStored() };
  const configured = /^[0-9a-f-]{36}$/.test(settings.deploymentId) && !!ENVIRONMENTS[settings.environment];

  // ---------------------------------------------------------------- date come la Function GL_Genestore-Get-Order
  function addWorkingDays(days) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    const step = days >= 0 ? 1 : -1;
    let left = Math.abs(days);
    while (left > 0) {
      d.setDate(d.getDate() + step);
      if (d.getDay() !== 0 && d.getDay() !== 6) left--;
    }
    return d;
  }
  function dayLabel(d) {
    return d.toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  }
  function shortDate(d) {
    return d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" });
  }

  // ---------------------------------------------------------------- Messenger
  let context = {};
  let messengerReady = false;
  let openWhenReady = false;
  function loadMessenger(hideLauncher) {
    if (!configured) return;
    (function (g, e, n, es, ys) {
      g["_genesysJs"] = e;
      g[e] = g[e] || function () { (g[e].q = g[e].q || []).push(arguments); };
      g[e].t = 1 * new Date();
      g[e].c = es;
      ys = document.createElement("script");
      ys.async = 1;
      ys.src = n;
      ys.charset = "utf-8";
      document.head.appendChild(ys);
    })(window, "Genesys", `https://apps.${ENVIRONMENTS[settings.environment]}/genesys-bootstrap/genesys.min.js`, {
      environment: settings.environment,
      deploymentId: settings.deploymentId,
    });
    window.Genesys("subscribe", "Messenger.ready", () => {
      messengerReady = true;
      if (openWhenReady) showMessenger();
    });
    if (hideLauncher) window.Genesys("subscribe", "Launcher.ready", () => window.Genesys("command", "Launcher.hide"));
    pushContext();
  }
  function showMessenger() {
    openWhenReady = false;
    window.Genesys("command", "Messenger.open", {}, () => {}, () => {});
  }
  function pushContext() {
    if (!configured || !window.Genesys) return;
    window.Genesys("command", "Database.set", { messaging: { customAttributes: context } });
  }
  function setContext(extra) {
    context = {
      customer_name: settings.customerName,
      customer_phone: settings.customerPhone.replace(/[^\d]/g, ""),
      ...context,
      ...extra,
    };
    pushContext();
  }
  function openChat(extra) {
    if (extra) setContext(extra);
    if (!configured) {
      openSettings("Per aprire la chat inserisci il deployment Messenger della tua org.");
      return;
    }
    if (messengerReady) showMessenger();
    else openWhenReady = true;
  }
  function newSession() {
    Object.keys(localStorage).filter((k) => k !== STORE).forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    location.reload();
  }

  // ---------------------------------------------------------------- pannello impostazioni
  let dialog;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function buildSettings() {
    dialog = document.createElement("dialog");
    dialog.className = "settings";
    const envOptions = Object.keys(ENVIRONMENTS)
      .map((k) => `<option value="${k}" ${k === settings.environment ? "selected" : ""}>${k} (${ENVIRONMENTS[k]})</option>`)
      .join("");
    dialog.innerHTML = `
      <form method="dialog">
        <h2>Impostazioni demo</h2>
        <small class="why"></small>
        <div class="row">
          <label>Cliente<input name="customerName" value="${esc(settings.customerName)}"></label>
          <label>Cellulare WhatsApp<input name="customerPhone" value="${esc(settings.customerPhone)}"></label>
        </div>
        <label>Deployment ID Messenger (GL - Genestore Messenger Deploy)
          <input name="deploymentId" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value="${esc(settings.deploymentId)}"></label>
        <label>Ambiente Genesys Cloud<select name="environment">${envOptions}</select></label>
        <label>Offerta di chat sulla pagina I miei ordini
          <select name="offerMode">
            <option value="journey" ${settings.offerMode === "journey" ? "selected" : ""}>Predictive Engagement (action map dell'org)</option>
            <option value="simulated" ${settings.offerMode === "simulated" ? "selected" : ""}>Simulata dal sito dopo 6 secondi</option>
          </select></label>
        <small>Le impostazioni restano in questo browser. Puoi anche passarle nell'URL: ?deploymentId=...&amp;environment=prod-euw1</small>
        <div class="actions">
          <button type="button" class="button secondary" data-action="reset">Nuova sessione chat</button>
          <span>
            <button type="button" class="button secondary" data-action="close">Annulla</button>
            <button type="submit" class="button green">Salva</button>
          </span>
        </div>
      </form>`;
    document.body.appendChild(dialog);
    dialog.querySelector('[data-action="close"]').onclick = () => dialog.close();
    dialog.querySelector('[data-action="reset"]').onclick = newSession;
    dialog.querySelector("form").addEventListener("submit", () => {
      const data = Object.fromEntries(new FormData(dialog.querySelector("form")).entries());
      data.deploymentId = data.deploymentId.trim();
      localStorage.setItem(STORE, JSON.stringify({ ...readStored(), ...data }));
      setTimeout(() => location.reload(), 50);
    });
  }
  function openSettings(why) {
    if (window.top !== window && window.parent.Genestore) {
      window.parent.Genestore.openSettings(why);
      return;
    }
    dialog.querySelector(".why").textContent = why || "";
    dialog.showModal();
  }

  // ---------------------------------------------------------------- offerta proattiva simulata
  function simulatedOffer(text, extra) {
    if (settings.offerMode !== "simulated") return;
    const box = document.createElement("div");
    box.className = "offer";
    box.innerHTML = `
      <div class="who"><img src="${base()}assets/gea-avatar.svg" alt=""> Gea · Assistenza Genestore</div>
      <p>${text}</p>
      <div class="actions">
        <button class="button secondary" data-action="no">No, grazie</button>
        <button class="button green" data-action="yes">Sì, scrivimi</button>
      </div>`;
    document.body.appendChild(box);
    box.querySelector('[data-action="no"]').onclick = () => box.remove();
    box.querySelector('[data-action="yes"]').onclick = () => { box.remove(); openChat(extra); };
    setTimeout(() => box.classList.add("show"), 6000);
  }

  function base() {
    return document.querySelector('script[src$="genestore.js"]').getAttribute("src").replace("genestore.js", "");
  }

  function init(options) {
    buildSettings();
    document.querySelectorAll("[data-settings]").forEach((el) => (el.onclick = () => openSettings()));
    document.querySelectorAll("[data-customer-first]").forEach((el) => (el.textContent = settings.customerName.split(" ")[0]));
    document.querySelectorAll("[data-customer-initial]").forEach((el) => (el.textContent = settings.customerName.charAt(0)));
    if (!configured && options.notice !== false) {
      const bar = document.createElement("div");
      bar.className = "notice";
      bar.innerHTML = 'Chat non ancora attiva: la demo non è collegata a un deployment Messenger. <button class="icon-button">Impostazioni demo</button>';
      bar.querySelector("button").onclick = () => openSettings();
      document.body.prepend(bar);
    }
    setContext(options.context || {});
    if (options.messenger !== false) loadMessenger(options.hideLauncher);
  }

  window.Genestore = { settings, configured, init, setContext, openChat, openSettings, newSession, simulatedOffer, addWorkingDays, dayLabel, shortDate };
})();
