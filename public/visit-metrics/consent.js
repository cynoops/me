import { messages } from './messages.js';

const entry = document.querySelector('script[data-visit-site]');
const { visitSite: site, stream } = entry.dataset;
const website = site === 'website';
const siteId = website ? 'com-cynoops' : 'com-cynoops-' + site;
const publicHosts = [siteId + '.web.app', siteId + '.firebaseapp.com',
  ...(website ? ['cynoops.com', 'www.cynoops.com'] : [site + '.cynoops.com'])];

// Preview channels, local development and embedded documents do not report visits.
if (window.top === window && publicHosts.includes(location.hostname)) installConsent();

function installConsent() {
  const storageKey = 'cynoops.analytics-consent.v1';
  const lifetime = 180 * 86400 * 1000;
  let choice = readChoice();
  let open = !choice;
  let frame;
  let lastPage;
  let expiryTimer;

  const host = document.createElement('div');
  host.id = 'cynoops-cookie-settings';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <link rel="stylesheet" href="/visit-metrics/consent.css">
    <button class="settings" type="button" aria-controls="panel"></button>
    <section id="panel" aria-labelledby="heading">
      <h2 id="heading"></h2><p class="description"></p><p class="state"></p>
      <a rel="noreferrer" target="_blank"></a>
      <div class="actions"><button type="button" class="decline"></button><button type="button" class="allow"></button></div>
    </section>`;
  const el = (selector) => root.querySelector(selector);
  const settings = el('.settings');
  settings.onclick = () => { open = true; render(); el('.decline').focus(); };
  el('.allow').onclick = () => saveChoice('granted');
  el('.decline').onclick = () => saveChoice('denied');
  document.body.append(host);

  function readChoice() {
    try {
      const item = JSON.parse(localStorage.getItem(storageKey));
      if (['granted', 'denied'].includes(item?.value) && item.expires > Date.now()) return item;
    } catch { /* Optional storage may be unavailable. */ }
    return null;
  }

  function render() {
    const lang = document.documentElement.lang.split('-')[0];
    const t = messages[lang] || messages.en;
    el('h2').textContent = t.title;
    el('.description').textContent = t.body;
    el('.state').textContent = choice ? t[choice.value] : '';
    el('.state').hidden = !choice;
    el('.allow').textContent = t.allow;
    el('.decline').textContent = t.decline;
    const link = el('a');
    link.textContent = t.privacy;
    link.href = 'https://cynoops.com/' + (['fr', 'de'].includes(lang) ? lang : 'en') + '/privacy/';
    settings.textContent = t.settings;
    settings.hidden = open;
    el('section').hidden = !open;
  }

  function saveChoice(value) {
    choice = { value, expires: Date.now() + lifetime };
    try { localStorage.setItem(storageKey, JSON.stringify(choice)); } catch { /* In-memory choice applies to this page. */ }
    open = false;
    applyChoice();
    settings.focus({ preventScroll: true });
  }

  function recordPage() {
    if (choice?.value !== 'granted' || choice.expires <= Date.now()) return;
    // The website router supplies only catalogued public paths. Apps report a
    // single visit per document, even on a private route or a token-bearing link.
    const path = website ? document.documentElement.dataset.visitPage : '/';
    if (!path || path === lastPage || !frame?.contentWindow?.recordVisit) return;
    lastPage = path;
    frame.contentWindow.recordVisit({ stream, path, title: website ? 'CYNOOPS ' + path : 'CYNOOPS ' + site.toUpperCase() });
  }

  function stopMeasurement() {
    if (frame) {
      frame.contentWindow['ga-disable-' + stream] = true;
      frame.remove();
      frame = null;
      lastPage = null;
    }
    let cookies;
    try { cookies = document.cookie; } catch { return; }
    for (const cookie of cookies.split(';')) {
      const name = cookie.trim().split('=')[0];
      if (/^cynoops_ga(?:_|$)/.test(name)) {
        document.cookie = name + '=; Path=/; Max-Age=0; SameSite=Lax';
      }
    }
  }

  function applyChoice() {
    render();
    clearTimeout(expiryTimer);
    if (choice) {
      expiryTimer = setTimeout(checkExpiry, Math.min(2147483647, Math.max(0, choice.expires - Date.now())));
    }
    if (choice?.value !== 'granted') { stopMeasurement(); return; }
    if (!frame) {
      frame = document.createElement('iframe');
      frame.hidden = true;
      frame.tabIndex = -1;
      frame.setAttribute('aria-hidden', 'true');
      frame.referrerPolicy = 'no-referrer';
      frame.onload = recordPage;
      frame.src = '/visit-metrics/frame.html';
      document.body.append(frame);
    }
    recordPage();
  }

  function checkExpiry() {
    if (choice && choice.expires <= Date.now()) { choice = null; open = true; }
    applyChoice();
  }
  function restoreChoice() {
    choice = readChoice();
    open = !choice;
    applyChoice();
  }
  window.addEventListener('storage', (event) => {
    if (event.key === storageKey || event.key === null) restoreChoice();
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) restoreChoice(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkExpiry(); });
  new MutationObserver(() => { render(); recordPage(); }).observe(document.documentElement, {
    attributes: true, attributeFilter: ['lang', 'data-visit-page'],
  });
  applyChoice();
}
