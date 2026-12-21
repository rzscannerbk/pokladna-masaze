// Jednoduchá kasa: Úkony → Platba → Účtenka. Vzhled (a/b/c) mění rozvržení, data a EET jsou společné.
const ik = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  hotove: ik('<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.8"/><path d="M6 12h.01M18 12h.01"/>'),
  karta: ik('<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>'),
  qr: ik('<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5M20.5 14v3M14 20.5h3M20.5 20.5h-.01"/>'),
  ok: ik('<path d="M4.5 12.5 10 18 19.5 7"/>'), plus: ik('<path d="M12 5v14M5 12h14"/>'), minus: ik('<path d="M5 12h14"/>'),
  zpet: ik('<path d="M15 5 8 12l7 7"/>'), uloz: ik('<path d="M12 4v11M7.5 11 12 15.5 16.5 11M4.5 20h15"/>'),
  hodiny: ik('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>'), pozor: ik('<path d="M12 4v10M12 19h.01"/>'),
};
const METODY = [['hotove', 'Hotově', 'Spočítá, kolik vrátit'], ['karta', 'Kartou', 'Částku zadáte do terminálu'], ['qr', 'QR kód', 'Ukáže kód s přesnou částkou']];
export const castka = n => (Number.isInteger(n) ? n.toLocaleString('cs-CZ') : n.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) + '\u00a0Kč';
const kusu = n => n + ' ' + (n === 1 ? 'úkon' : n < 5 ? 'úkony' : 'úkonů');
// Nabídka bankovek: nejbližší vyšší násobky 100, 500, 1000 a 2000
export const bankovky = c => [...new Set([100, 500, 1000, 2000].map(k => Math.ceil(c / k) * k))].filter(x => x > c).slice(0, 3);

export function vytvorKasu(api) {
  const { $, esc, el } = api;
  let krok = 'ukony', prijato = '', doklad = null, uctenka = null, bezi = false, beh = 0;
  const vzhled = () => document.documentElement.dataset.vzhled;
  const kosik = () => api.kosik();
  const pocet = () => kosik().reduce((a, p) => a + p.mnozstvi, 0);
  const vKosiku = u => kosik().find(p => p.nazev === u.nazev && p.cena === u.cena);

  // Ceník + položky s vlastní částkou, které jsou právě v košíku
  function polozky() {
    const c = api.cenik().map(u => ({ nazev: u.nazev, cena: u.cena, cas: api.delka(u.nazev) }));
    for (const p of kosik()) if (!c.some(u => u.nazev === p.nazev && u.cena === p.cena)) c.push({ nazev: p.nazev, cena: p.cena, cas: 0 });
    return c.map(u => ({ ...u, ks: (vKosiku(u) || {}).mnozstvi || 0 }));
  }
  function zmen(u, o) {
    const k = kosik(), p = vKosiku(u);
    if (p) { p.mnozstvi += o; if (p.mnozstvi <= 0) k.splice(k.indexOf(p), 1); }
    else if (o > 0) k.push({ nazev: u.nazev, cena: u.cena, mnozstvi: 1 });
    if (navigator.vibrate) navigator.vibrate(12);
  }

  const kroky = n => `<div class="ks-kroky" aria-hidden="true">${['Úkon', 'Platba', 'Účtenka'].map((t, i) => `<span class="${i <= n ? 'je' : ''} ${i === n ? 'ted' : ''}">${t}</span>`).join('')}</div>`;

  function kresliUkony() {
    const v = vzhled(), P = polozky(), s = api.soucet(), n = pocet();
    const cas = u => u.cas ? u.cas + ' min' : 'vlastní';
    const radek = (u, i) => v === 'a' ? `<div class="ks-dl ${u.ks ? 'je' : ''}"><button class="ks-dl-t" data-plus="${i}" aria-label="Přidat ${esc(u.nazev)}"><span class="ks-dl-h"><b>${esc(u.nazev)}</b>${u.ks ? `<i>${u.ks}</i>` : ''}</span><span class="ks-dl-d"><small>${u.ks ? '' : cas(u)}</small><em>${castka(u.cena)}</em></span></button>${u.ks ? `<button class="ks-ub" data-minus="${i}" aria-label="Ubrat ${esc(u.nazev)}">${I.minus}</button>` : ''}</div>`
      : v === 'b' ? `<div class="ks-rd ${u.ks ? 'je' : ''}"><span><b>${esc(u.nazev)}</b><small>${cas(u)}, ${castka(u.cena)}</small></span>${u.ks ? `<button class="ks-kr" data-minus="${i}" aria-label="Ubrat ${esc(u.nazev)}">${I.minus}</button><strong>${u.ks}</strong>` : ''}<button class="ks-kr plus" data-plus="${i}" aria-label="Přidat ${esc(u.nazev)}">${I.plus}</button></div>`
      : `<button class="ks-pl ${u.ks ? 'je' : ''}" data-prep="${i}" aria-pressed="${!!u.ks}"><i>${u.ks > 1 ? u.ks : u.ks ? I.ok : ''}</i><span><b>${esc(u.nazev)}</b><small>${cas(u)}</small></span><em>${castka(u.cena)}</em></button>`;
    const vlastni = `<button class="ks-vl" data-vlastni>${I.plus}Vlastní částka</button>`;
    const pata = v === 'a' ? `<footer class="ks-pata radek"><div><small>${n ? kusu(n) : 'Zatím nic'}</small><strong>${castka(s)}</strong></div><button class="ks-hl" data-dal ${s > 0 ? '' : 'disabled'}>Zaplatit</button></footer>`
      : v === 'b' ? `<footer class="ks-pata tri">${METODY.map(([k, t]) => `<button class="ks-hl sl" data-dal="${k}" ${s > 0 ? '' : 'disabled'}>${I[k]}${t}</button>`).join('')}</footer>`
      : `<footer class="ks-pata"><button class="ks-hl mezi" data-dal ${s > 0 ? '' : 'disabled'}><span>Pokračovat</span><span>${castka(s)}</span></button></footer>`;
    const rolovat = el.querySelector('.ks-obsah'), y = rolovat && el.dataset.krok === 'ukony' ? rolovat.scrollTop : 0;
    el.innerHTML = `${v === 'c' ? kroky(0) : ''}${v === 'b' ? `<div class="ks-suma"><small>${n ? 'Celkem za ' + kusu(n) : 'Vyberte úkon'}</small><h2>${castka(s)}</h2></div>` : ''}
      <div class="ks-obsah">${v === 'b' ? '' : `<h2 class="ks-nadpis">${v === 'a' ? 'Co dnes účtujete?' : 'Vyberte masáž'}</h2>`}<div class="ks-seznam">${P.map(radek).join('')}</div>${vlastni}</div>${pata}`;
    el.querySelector('.ks-obsah').scrollTop = y;
    el.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.plus) zmen(P[+d.plus], 1);
      else if (d.minus) zmen(P[+d.minus], -1);
      else if (d.prep) zmen(P[+d.prep], P[+d.prep].ks ? -P[+d.prep].ks : 1);
      else if ('vlastni' in d) await api.pridejVlastni();
      else if ('dal' in d) { if (d.dal) api.nastavPlatbu(d.dal); prijato = ''; return jdi('platba'); }
      else return;
      if (krok === 'ukony') kresli();
    };
  }

  function detail(m) {
    const c = api.soucet();
    if (m === 'hotove') return `<div class="ks-det"><label for="ks-prijato">Přijato od zákazníka</label><input id="ks-prijato" type="text" inputmode="decimal" autocomplete="off" placeholder="nepovinné" value="${esc(prijato)}">
      <div class="ks-bank"><button data-bank="${c}">Přesně</button>${bankovky(c).map(b => `<button data-bank="${b}">${castka(b)}</button>`).join('')}</div>
      <div class="ks-vratit" id="ks-vratit"></div></div>`;
    if (m === 'karta') return `<div class="ks-det ks-text">Zadejte do terminálu <b>${castka(c)}</b>. Až platba projde, potvrďte ji dole.</div>`;
    return `<div class="ks-det ks-qr" id="ks-qr"></div>`;
  }
  async function kresliQr() {
    const muj = ++beh, d = await api.qrPlatba(api.soucet()), m = el.querySelector('#ks-qr');
    if (!m || muj !== beh) return;
    if (d.canvas) { m.append(d.canvas); d.canvas.setAttribute('role', 'img'); d.canvas.setAttribute('aria-label', 'QR kód pro platbu'); m.insertAdjacentHTML('beforeend', `<p>Částka je v kódu vyplněná.<br>Variabilní symbol ${esc(d.vs)}</p>`); if (vzhled() === 'c') ukazDetail(); }
    else if (d.obrazek) m.innerHTML = `<img src="${esc(d.obrazek)}" alt="QR kód pro platbu"><p>Zákazník zadá částku sám.</p>`;
    else { m.innerHTML = '<p>QR kód se ukáže, až v nastavení doplníte číslo účtu.</p><button class="ks-vl" data-nast>Otevřít nastavení</button>'; }
  }
  // vzhled C: rozbalený detail pod kartou dorolovat do viditelné části
  function ukazDetail() { const o = el.querySelector('.ks-obsah'), d = el.querySelector('.ks-det'); if (d) o.scrollTop += Math.max(0, d.getBoundingClientRect().bottom + 12 - o.getBoundingClientRect().bottom); }
  function ukazVraceni() {
    const o = el.querySelector('#ks-vratit'); if (!o) return;
    const p = api.cislo(prijato), v = Math.round((p - api.soucet()) * 100) / 100;
    o.className = 'ks-vratit' + (v < 0 ? ' chybi' : ''); o.hidden = !(p > 0);
    o.innerHTML = p > 0 ? `<span>${v < 0 ? 'Chybí' : 'Vrátit'}</span><strong>${castka(Math.abs(v))}</strong>` : '';
    el.querySelectorAll('[data-bank]').forEach(b => b.classList.toggle('je', +b.dataset.bank === p));
  }
  function kresliPlatbu() {
    const v = vzhled(), m = api.platba(), c = api.soucet();
    const tl = METODY.map(([k, t, s]) => `<button class="ks-met ${k === m ? 'je' : ''}" data-met="${k}" aria-pressed="${k === m}"><span class="ks-ik">${I[k]}</span><span><b>${t}</b>${v === 'c' ? `<small>${s}</small>` : ''}</span></button>${v === 'c' && k === m ? detail(m) : ''}`).join('');
    const nazev = METODY.find(x => x[0] === m)[1];
    el.innerHTML = `${v === 'c' ? kroky(1) : `<div class="ks-hlava"><button class="ks-zpet" data-zpet aria-label="Zpět na úkony">${I.zpet}</button>${v === 'b' ? `<b>${nazev}</b>` : ''}</div>`}
      <div class="ks-suma"><small>${v === 'c' ? esc(kosik().map(p => (p.mnozstvi > 1 ? p.mnozstvi + '× ' : '') + p.nazev).join(', ')) : 'K zaplacení'}</small><h2>${castka(c)}</h2></div>
      <div class="ks-obsah">${v === 'b' ? detail(m) : `<div class="ks-metody">${tl}</div>${v === 'a' ? detail(m) : ''}`}</div>
      <footer class="ks-pata">${v === 'c' ? '<button class="ks-odkaz" data-zpet>Zpět na úkony</button>' : ''}<button class="ks-hl" data-hotovo>${m === 'hotove' ? 'Dokončit a odeslat na EET' : 'Zaplaceno, odeslat na EET'}</button></footer>`;
    if (m === 'hotove') { ukazVraceni(); el.querySelector('#ks-prijato').oninput = e => { prijato = e.target.value; ukazVraceni(); }; }
    if (m === 'qr') kresliQr();
    if (v === 'c') ukazDetail();
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b || bezi) return;
      const d = b.dataset;
      if (d.met) { api.nastavPlatbu(d.met); kresli(); }
      else if (d.bank) { prijato = String(+d.bank).replace('.', ','); el.querySelector('#ks-prijato').value = prijato; ukazVraceni(); }
      else if ('zpet' in d) api.zpet();
      else if ('nast' in d) api.nastaveni();
      else if ('hotovo' in d) dokonci(b);
    };
  }

  async function dokonci(b) {
    if (bezi) return;
    const m = api.platba(), c = api.soucet();
    const p = m === 'hotove' ? (api.cislo(prijato) || null) : null;
    if (p != null && p < c) return api.toast('Přijatá částka je nižší než celkem.', 'chyba');
    bezi = true; b.disabled = true; b.textContent = 'Odesílám na EET…';
    try {
      doklad = await api.vytvorDoklad({ polozky: kosik().map(x => ({ ...x })), celkem: c, platba: m, prijato: p });
      api.vyprazdni(); prijato = '';
      await pripravUctenku();
      api.uklidHlasky(); krok = 'uctenka'; api.zapisKrok('uctenka', true); kresli();
    } catch (e) { api.toast('Doklad se nepodařilo uložit: ' + e.message, 'chyba'); }
    finally { bezi = false; if (krok === 'platba' && b.isConnected) kresliPlatbu(); }
  }

  async function pripravUctenku() {
    const cv = api.uctenkaCanvas(doklad);
    const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (uctenka) URL.revokeObjectURL(uctenka.url);
    uctenka = { blob, url: URL.createObjectURL(blob) };
  }
  // Text stavu EET srozumitelně pro obsluhu
  function stavEet(d) {
    const test = d.eet.prostredi !== 'produkce';
    if (d.eetStav === 'ok') return ['ok', I.ok, test ? 'Odesláno na testovací EET' : 'Odesláno na EET', test ? 'Zkušební režim, tržba se neeviduje.' : castka(d.celkem)];
    if (d.eetStav === 'overeno') return ['ceka', I.ok, 'Ověřeno', 'Ověřovací režim, tržba se neeviduje.'];
    if (d.eetStav === 'chyba') return ['chyba', I.pozor, 'EET doklad odmítlo', d.eet.zprava || 'Podrobnosti jsou v seznamu dokladů.'];
    return ['ceka', I.hodiny, 'Uloženo, na EET čeká', /certifik/i.test(d.eet.zprava || '') ? 'Chybí certifikát. Nahrajte ho v nastavení EET.' : 'Odešle se samo, až bude spojení.'];
  }
  function kresliUctenku() {
    const [t, i, h, s] = stavEet(doklad);
    el.innerHTML = `${vzhled() === 'c' ? kroky(2) : ''}<div class="ks-vysl ${t}"><span class="ks-vik">${i}</span><div><h2>${h}</h2><small>${esc(s)}</small></div></div>
      <div class="ks-obsah ks-uct"><img src="${uctenka.url}" alt="Účtenka ${esc(doklad.id)}, ${castka(doklad.celkem)}"></div>
      <footer class="ks-pata dve"><button class="ks-hl ks-pulz" data-novy>${I.plus}Nový úkon</button><button class="ks-ved" data-uloz>${I.uloz}Uložit účtenku</button></footer>`;
    el.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if ('uloz' in b.dataset) api.uloz(uctenka.blob, `uctenka-${doklad.id}.png`);
      else if ('novy' in b.dataset) api.zpet();
    };
  }

  function kresli() {
    if (krok === 'platba' && !(api.soucet() > 0)) krok = 'ukony';
    if (krok === 'uctenka' && !doklad) krok = 'ukony';
    beh++;
    ({ ukony: kresliUkony, platba: kresliPlatbu, uctenka: kresliUctenku })[krok]();
    el.dataset.krok = krok; document.documentElement.dataset.krok = krok;
  }
  function jdi(k) { api.uklidHlasky(); krok = k; api.zapisKrok(k); kresli(); }
  return {
    kresli,
    krok: () => krok,
    // z historie (tlačítko / tah zpět); k účtence se dopředu nevrací
    nastavKrok(k) { if (bezi) return; krok = k === 'platba' ? 'platba' : k === 'uctenka' && doklad ? 'uctenka' : 'ukony'; },
    // po změně vzhledu má rozpracovaná účtenka dostat nové logo
    async vzhledZmenen() {
      if (!doklad || krok !== 'uctenka') return;
      await pripravUctenku();
      if (krok === 'uctenka' && !el.hidden) kresli();
    },
    // doklad se mezitím doposlal z fronty → překreslit stav i účtenku
    async dokladZmenen(d) {
      if (krok !== 'uctenka' || !doklad || d.klic !== doklad.klic) return;
      doklad = d; await pripravUctenku();
      if (krok === 'uctenka' && !el.hidden) kresli();
    },
  };
}
