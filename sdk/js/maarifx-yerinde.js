/*!
 * MaarifX Yerinde 2.0 — çözümü yeni bir ekranda değil, sayfanızdaki sorunun üstünde çizer.
 * Bağımlılığı yoktur. <script src> ile yüklenince window.MaarifXYerinde olur.
 */
(function (kok, kur) {
  var M = kur(); kok.MaarifXYerinde = M;
  if (typeof module === 'object' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const TABAN = 'https://api2.ogretimsayfam.com', CUBUK = 44, ALTYAZI = 46, SERIT = 18, ARA = 12, KENAR = 8, OKUNUR = 17, RAHAT = 27; // satır yüksekliği px: en az / rahat
  const SAYFA = typeof document !== 'undefined';
  const bekle = ms => new Promise(r => setTimeout(r, ms)), kis = (v, a, b) => Math.max(a, Math.min(b, v));
  const kesisir = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
  class MaarifXHatasi extends Error { constructor(mesaj, kod, ek) { super(mesaj); this.name = 'MaarifXHatasi'; this.kod = kod; Object.assign(this, ek); } }

  // ─── Soru görseli: ekranda ne görünüyorsa o gönderilir ───
  // Öğenin içindeki görüntünün gerçekten kapladığı dikdörtgen (kenarlık, iç boşluk ve object-fit düşülür), görünüm alanı px
  function gorunenKutu(el, bolge) {
    const r = el.getBoundingClientRect(), c = getComputedStyle(el), n = k => parseFloat(c[k]) || 0, o = el.offsetWidth ? r.width / el.offsetWidth : 1;
    let k = { x: r.left, y: r.top, w: r.width, h: r.height };
    if (el.tagName === 'IMG' || el.tagName === 'CANVAS') {
      const sol = (n('borderLeftWidth') + n('paddingLeft')) * o, ust = (n('borderTopWidth') + n('paddingTop')) * o;
      k = { x: r.left + sol, y: r.top + ust, w: r.width - sol - (n('borderRightWidth') + n('paddingRight')) * o, h: r.height - ust - (n('borderBottomWidth') + n('paddingBottom')) * o };
      const W = el.naturalWidth || el.width, H = el.naturalHeight || el.height, f = c.objectFit;
      if (W && H && (f === 'contain' || f === 'scale-down')) { const s = Math.min(k.w / W, k.h / H, f === 'scale-down' ? o : Infinity), w = W * s, h = H * s, [px, py] = (c.objectPosition || '50% 50%').split(' ').map(v => /%$/.test(v) ? parseFloat(v) / 100 : .5); k = { x: k.x + (k.w - w) * px, y: k.y + (k.h - h) * py, w, h }; }
    }
    if (bolge) k = { x: k.x + bolge.x * o, y: k.y + bolge.y * o, w: bolge.w * o, h: bolge.h * o };
    return k;
  }
  const blobYap = (c, tur) => new Promise((r, j) => { try { c.toBlob(b => b ? r(b) : j(new Error('boş görüntü')), tur || 'image/png'); } catch (e) { j(e); } });
  async function tuvaleAl(kaynak, W, H, sx, sy, sw, sh) {
    const s = Math.min(1, 2600 / Math.max(sw, sh)), b = Math.max(s, Math.min(3, 900 / Math.max(1, sw))), c = document.createElement('canvas'); c.width = Math.round(sw * b); c.height = Math.round(sh * b);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(kaynak, sx, sy, sw, sh, 0, 0, c.width, c.height); return blobYap(c);
  }
  async function gorselAl(el, a) {
    if (a.gorsel) { const g = typeof a.gorsel === 'function' ? await a.gorsel(el) : a.gorsel; if (g instanceof Blob) return g; if (g instanceof HTMLCanvasElement) return blobYap(g); if (typeof g === 'string') return (await fetch(g)).blob(); throw new MaarifXHatasi('gorsel: Blob, canvas ya da URL döndürmeli', 'gorsel'); }
    const B = a.bolge, imgMi = el.tagName === 'IMG';
    if (imgMi || el.tagName === 'CANVAS') {
      if (imgMi && !(el.complete && el.naturalWidth)) await el.decode();
      const W = imgMi ? el.naturalWidth : el.width, H = imgMi ? el.naturalHeight : el.height, r = gorunenKutu(el), o = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
      let k = [0, 0, W, H], kx = W / r.w, ky = H / r.h;
      if (getComputedStyle(el).objectFit === 'cover') { const s = Math.min(W / r.w, H / r.h), w = r.w * s, h = r.h * s; k = [(W - w) / 2, (H - h) / 2, w, h]; kx = ky = s; }
      if (B) k = [k[0] + B.x * o * kx, k[1] + B.y * o * ky, B.w * o * kx, B.h * o * ky];
      try { return await tuvaleAl(el, W, H, ...k); } catch (e) {
        if (!imgMi) throw new MaarifXHatasi('Tuval başka siteden görsel içerdiği için okunamıyor; gorsel seçeneğiyle Blob verin', 'gorsel');
        try { const b = await (await fetch(el.currentSrc || el.src, { credentials: 'include' })).blob(), i = await createImageBitmap(b); return await tuvaleAl(i, W, H, ...k); }
        catch (_) { throw new MaarifXHatasi('Soru görseli başka sitede ve CORS izni yok; gorsel seçeneğiyle Blob verin', 'gorsel'); }
      }
    }
    // Yazı olarak duran soru: sayfadaki görüntü çeviricisi varsa kullanılır
    const k = window.htmlToImage, h2 = window.html2canvas; if (k?.toBlob) return k.toBlob(el, { pixelRatio: 2, backgroundColor: '#fff' }); if (h2) return blobYap(await h2(el, { scale: 2, backgroundColor: '#fff' }));
    throw new MaarifXHatasi('Bu öğe görsel değil. gorsel: () => Blob verin ya da sayfaya html-to-image / html2canvas ekleyin', 'gorsel');
  }

  // ─── Sayfa: boş yer, kâğıt rengi, kaydırma kabı ───
  const kaydirirMi = c => /(auto|scroll|overlay)/.test(c.overflowY + c.overflowX);
  function kapBul(el) { for (let e = el.parentElement; e && e !== document.body && e !== document.documentElement; e = e.parentElement) if (kaydirirMi(getComputedStyle(e)) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) return e; return document.body; }
  function renkCoz(s) { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/.exec(s || ''); return m ? [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]] : null; }
  function zeminRengi(el) { for (let e = el.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e), r = renkCoz(c.backgroundColor); if (r && r[3] > .95) return { r, desenli: c.backgroundImage !== 'none', el: e }; if (c.backgroundImage !== 'none') return { r: r && r[3] > .5 ? r : [255, 255, 255, 1], desenli: true, el: e }; } return { r: [255, 255, 255, 1], desenli: false }; }
  const parlak = ([r, g, b]) => (.2126 * r + .7152 * g + .0722 * b) / 255;
  // Verilen alanlardan hangileri boş? Yazıların gerçek satır kutularına ve görsel öğelere bakılır; sorunun kendisi sayılmaz.
  function doluluk(kap, hedef, atla, R) {
    const D = R.map(() => false), isle = r => { if (r.width < 2 || r.height < 2) return; const k = { x: r.left, y: r.top, w: r.width, h: r.height }; R.forEach((a, i) => { if (!D[i] && kesisir(a, k)) D[i] = true; }); };
    const Y = document.createTreeWalker(kap, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode(n) {
      if (n.nodeType === 3) return n.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      if (n === hedef || n === atla || /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT)$/.test(n.tagName)) return NodeFilter.FILTER_REJECT;
      const c = getComputedStyle(n); return c.display === 'none' || c.visibility === 'hidden' || +c.opacity === 0 ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    } }), A = document.createRange(); let n, say = 0;
    while ((n = Y.nextNode()) && say++ < 6000 && D.includes(false)) {
      if (n.nodeType === 3) { A.selectNodeContents(n); for (const r of A.getClientRects()) isle(r); }
      else if (/^(IMG|CANVAS|VIDEO|IFRAME|INPUT|BUTTON|TEXTAREA|SELECT|OBJECT|EMBED|svg)$/.test(n.tagName)) isle(n.getBoundingClientRect());
      else if (!n.contains(hedef)) { const c = getComputedStyle(n), b = renkCoz(c.backgroundColor); if ((b && b[3] > .05) || parseFloat(c.borderTopWidth) > 0) isle(n.getBoundingClientRect()); }
    }
    return D;
  }
  // Tek büyük tuval kullanan defterlerde (bolge seçeneği) boşluk piksellerden okunur
  function tuvalBos(el, r) { if (el.tagName !== 'CANVAS') return true; try { const k = gorunenKutu(el), sx = el.width / k.w, sy = el.height / k.h, c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(el, (r.x - k.x) * sx, (r.y - k.y) * sy, r.w * sx, r.h * sy, 0, 0, 48, 48); const d = x.getImageData(0, 0, 48, 48).data; let a = 255, b = 0; for (let i = 0; i < d.length; i += 4) { const v = d[i + 3] < 9 ? 255 : (d[i] + d[i + 1] + d[i + 2]) / 3; a = Math.min(a, v); b = Math.max(b, v); } return b - a < 40; } catch (e) { return false; } }

  const STIL = `:host{all:initial;position:absolute;left:0;top:0;width:0;height:0;display:block;font:500 14px/1.35 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color-scheme:light}
    *{box-sizing:border-box}.kok{position:absolute;left:0;top:0;transform-origin:0 0}
    iframe{position:absolute;border:0;background:transparent;color-scheme:light;opacity:0;transition:opacity .25s}iframe.acik{opacity:1}
    .kart{position:absolute;border-radius:12px;border:1px solid var(--cizgi);background:var(--zemin);opacity:0;transition:opacity .25s;pointer-events:none}.kart.acik{opacity:1}.kart.yuzen{box-shadow:0 10px 32px rgba(18,28,48,.18)}
    .tut{position:absolute;height:20px;border:0;padding:0;background:transparent;cursor:grab;touch-action:none;display:none}.tut::after{content:'';position:absolute;left:50%;top:8px;width:36px;height:4px;margin-left:-18px;border-radius:2px;background:var(--iz)}.tut:hover::after,.tut:focus-visible::after{background:var(--soluk)}.tut:active{cursor:grabbing}.tut.acik{display:block}.tut:focus-visible{outline:2px solid var(--dolu);outline-offset:-2px;border-radius:12px}
    .cerceve{position:absolute;border:2px solid var(--dolu);border-radius:6px;pointer-events:none;opacity:0;transition:opacity .2s}.cerceve.acik{opacity:.55;animation:nabiz 1.6s ease-in-out infinite}@keyframes nabiz{50%{opacity:.2}}
    .hap{position:absolute;display:none;align-items:center;gap:10px;min-height:44px;max-width:min(440px,92vw);padding:6px 8px 6px 14px;border-radius:12px;background:var(--zemin);color:var(--yazi);border:1px solid var(--cizgi);box-shadow:0 4px 16px rgba(18,28,48,.12);width:max-content}.hap.acik{display:flex}
    .hap i{flex:none;width:72px;height:4px;border-radius:2px;background:var(--iz);overflow:hidden}.hap i b{display:block;height:100%;width:0;background:var(--dolu);transition:width .4s}.hap.hata i{display:none}
    .hap button{flex:none;min-height:32px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:var(--soluk);font:inherit;cursor:pointer}.hap button.ana{background:var(--dolu);color:var(--zemin)}.hap button:hover{color:var(--yazi)}.hap button.ana:hover{color:var(--zemin)}.hap button:focus-visible{outline:2px solid var(--dolu);outline-offset:1px}
    :host{--zemin:#fff;--cizgi:#dfe4ec;--yazi:#1d2738;--soluk:#5a677c;--iz:#dbe1ea;--dolu:#2f62d9}:host(.koyu){--zemin:#1b2230;--cizgi:#323c4f;--yazi:#eef2f9;--soluk:#aab6ca;--iz:#3a465b;--dolu:#7ba4ff}
    @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}`;

  class Cozum {
    constructor(a) {
      const h = typeof a.hedef === 'string' ? document.querySelector(a.hedef) : a.hedef; if (!(h instanceof Element)) throw new MaarifXHatasi('hedef bulunamadı: soru öğesini ya da seçicisini verin', 'hedef');
      this.a = { taban: TABAN, tahta: 'otomatik', cubuk: true, altyazi: true, yerAc: true, otomatikOynat: true, zIndex: 1000, tema: 'otomatik', kagit: 'otomatik', bitince: 'kalsin', ...a }; this.hedef = h; this.dinle = {}; this.durum = { asama: 'basliyor', oynuyor: false, zaman: 0, sure: 0, adim: 0, adimSayisi: 0 }; this._no = 0; this._bekleyen = new Map(); this._mrg = null;
      this.bitti = new Promise(r => this._bittiCoz = r); this._kur();
    }
    // ─── Olaylar: hazir · oynat · durdu · adim · zaman · bitti · cizimsiz · ipucu · dokunus · hata · kapandi · durum ───
    on(ad, f) { (this.dinle[ad] = this.dinle[ad] || new Set()).add(f); return this; }
    off(ad, f) { this.dinle[ad]?.delete(f); return this; }
    _de(ad, v) { for (const f of this.dinle[ad] || []) try { f(v, this); } catch (e) { console.error('[MaarifX]', e); } }
    oynat() { this._yolla('oynat'); } duraklat() { this._yolla('duraklat'); } git(ms) { this._yolla('git', ms); } adim(n) { this._yolla('adim', n); } hiz(x) { this._yolla('hiz', x); } ses(v) { this._yolla('ses', !!v); }
    altyazi(v) { this.a.altyazi = !!v; this._yolla('altyazi', !!v); this.yerlestir(); }
    /** Çizimin saydam PNG'si. bolge: 'tahta' = beyaz alan notları, 'soru' = yalnız soru üstü işaretler, 'soru+isaret' = soruyla birlikte */
    async gorsel(bolge = 'tahta') {
      const no = ++this._no, s = new Promise((r, j) => { this._bekleyen.set(no, [r, j]); setTimeout(() => { if (this._bekleyen.delete(no)) j(new MaarifXHatasi('Görsel alınamadı', 'zaman')); }, 20000); }); this._yolla('gorsel', bolge === 'tahta' ? 'tahta' : 'soru', { no }); const b = await s;
      if (bolge !== 'soru+isaret' || !this._soruBlob) return b; const [i, m] = await Promise.all([createImageBitmap(this._soruBlob), createImageBitmap(b)]), c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.drawImage(m, 0, 0, c.width, c.height); return blobYap(c);
    }
    kapat() { if (this._kapali) return; this._kapali = true; cancelAnimationFrame(this._raf); clearTimeout(this._settle); window.removeEventListener('message', this._ileti); window.removeEventListener('resize', this._boy); this._iptal?.abort(); this._yerGeri(); this.ev.remove(); if (this._kapStil !== undefined) this.kap.style.position = this._kapStil; acik.delete(this.hedef); this._de('kapandi'); this._bittiCoz(this); }

    _kur() {
      this.kap = kapBul(this.hedef); const c = getComputedStyle(this.kap); if (this.kap !== document.body && c.position === 'static') { this._kapStil = this.kap.style.position; this.kap.style.position = 'relative'; }
      this.ev = document.createElement('maarifx-yerinde'); this.ev.style.cssText = `position:absolute;left:0;top:0;width:0;height:0;z-index:${+this.a.zIndex || 0}`; const g = this.ev.attachShadow({ mode: 'closed' }); g.innerHTML = `<style>${STIL}</style><div class="kok"><div class="cerceve"></div><div class="kart"></div><button class="tut" type="button" aria-label="Notları taşı (ok tuşları)"></button><div class="hap" role="status"><span></span><i><b></b></i><button class="ana" type="button" hidden>Yeniden dene</button><button class="vaz" type="button">Vazgeç</button></div></div>`;
      const q = s => g.querySelector(s); this.kokEl = q('.kok'); this.kart = q('.kart'); this.tut = q('.tut'); this.hap = q('.hap'); this.cerceve = q('.cerceve'); q('.vaz').onclick = () => this.kapat(); q('.ana').onclick = () => this._yeniden?.(); this.kap.appendChild(this.ev);
      const z = zeminRengi(this.hedef), koyu = parlak(z.r) < .45; this._zemin = z; if (this.a.tema === 'koyu' || (this.a.tema === 'otomatik' && koyu)) this.ev.classList.add('koyu');
      this._ileti = e => { if (this.cer && e.source === this.cer.contentWindow && e.origin === this.koken) this._olay(e.data); }; window.addEventListener('message', this._ileti);
      this._boy = () => { clearTimeout(this._boyZ); this._boyZ = setTimeout(() => this.yerlestir(), 160); }; window.addEventListener('resize', this._boy); this._surukle(); this._izle();
    }
    // Soru öğesi kayınca / büyüyünce katman aynı karede peşinden gider; ölçek değiştiyse durulunca yeniden dizilir
    _soruKutu() { const o = this.ev.getBoundingClientRect(), k = gorunenKutu(this.hedef, this.a.bolge); return { x: k.x - o.left, y: k.y - o.top, w: k.w, h: k.h }; }
    _izle() {
      const tik = () => { if (this._kapali) return; if (!this.hedef.isConnected) return this.kapat(); const k = this._soruKutu(), s = this._soru;
        if (s && k.w > 1) { const d = k.w / s.w, t = Math.abs(d - 1) > .002, tr = Math.abs(k.x - s.x) > .4 || Math.abs(k.y - s.y) > .4 || t ? `translate(${k.x - s.x * d}px,${k.y - s.y * d}px) scale(${d})` : ''; if (tr !== this._tr) { this.kokEl.style.transform = this._tr = tr; } if (t) { if (Math.abs(d - (this._sonD || 1)) > .001) { this._sonD = d; clearTimeout(this._settle); this._settle = setTimeout(() => this.yerlestir(), 180); } } else this._sonD = 1; }
        this.ev.style.display = k.w > 1 ? '' : 'none'; this._raf = requestAnimationFrame(tik); }; this._raf = requestAnimationFrame(tik);
    }
    _haber(metin, yuzde, hata) { const k = this._soruKutu(), h = this.hap; this._soru = this._soru || k; h.classList.add('acik'); h.classList.toggle('hata', !!hata); h.querySelector('span').textContent = metin; if (yuzde != null) h.querySelector('b').style.width = yuzde + '%'; h.querySelector('.ana').hidden = !(hata && this._yeniden); h.querySelector('.vaz').textContent = hata ? 'Kapat' : 'Vazgeç'; h.style.left = this._soru.x + 'px'; h.style.top = this._soru.y + this._soru.h + ARA + 'px'; const c = this.cerceve; Object.assign(c.style, { left: this._soru.x - 4 + 'px', top: this._soru.y - 4 + 'px', width: this._soru.w + 8 + 'px', height: this._soru.h + 8 + 'px' }); c.classList.toggle('acik', !hata); }
    _haberSil() { this.hap.classList.remove('acik'); this.cerceve.classList.remove('acik'); }

    // ─── İstek ───
    async baslat() {
      this._yeniden = () => { this._yeniden = null; this.baslat(); };
      try {
        let u = this.a.url;
        if (!u) {
          this._haber('Soru gönderiliyor…', 4); const g = this._soruBlob = await gorselAl(this.hedef, this.a); if (this._kapali) return; this._iptal = new AbortController(); let y; const i = this.a.istek;
          if (typeof i === 'function') y = await i({ gorsel: g, sinif: this.a.sinif, metin: this.a.metin || '', signal: this._iptal.signal });
          else if (typeof i === 'string') { const f = new FormData(); f.append('image', g, 'soru.png'); if (this.a.sinif) f.append('classLevel', this.a.sinif); if (this.a.metin) f.append('text', this.a.metin); const r = await fetch(i, { method: 'POST', body: f, headers: this.a.basliklar || {}, credentials: 'same-origin', signal: this._iptal.signal }); y = await r.json().catch(() => ({})); if (!r.ok) throw new MaarifXHatasi(y.error || y.message || 'Soru gönderilemedi (' + r.status + ')', 'istek', { durum: r.status }); }
          else throw new MaarifXHatasi('istek verin: kendi sunucunuzdaki adres ya da işlev. API anahtarı tarayıcıya konmaz.', 'ayar');
          u = typeof y === 'string' ? y : y?.inline_url || y?.live_url || y?.view_url; this.istekNo = y?.requestId; if (!u) throw new MaarifXHatasi('Yanıtta inline_url, live_url ya da view_url yok', 'istek');
        }
        if (!this._kapali) { this._haber('Çözüm hazırlanıyor…', 8); this._cerceveAc(u); }
      } catch (e) { if (this._kapali || e?.name === 'AbortError') return; this._hata(e instanceof MaarifXHatasi ? e : new MaarifXHatasi(e?.message || String(e), 'ag')); }
    }
    _cerceveAc(url) {
      let u; try { u = new URL(url); } catch (e) { throw new MaarifXHatasi('Geçersiz çözüm adresi', 'istek'); }
      if (u.origin !== new URL(this.a.taban).origin) throw new MaarifXHatasi('Çözüm adresi ' + u.origin + ' beklenen sunucuda değil (taban: ' + this.a.taban + ')', 'istek');
      u.pathname = u.pathname.replace(/canvas\.html$/, 'yerinde.html'); this.koken = u.origin; this.cer?.remove(); this.olcu = null; this._acildi = false;
      const f = this.cer = document.createElement('iframe'); f.title = 'MaarifX çözümü'; f.allow = 'autoplay'; f.setAttribute('scrolling', 'no'); Object.assign(f.style, { width: '320px', height: '200px', clipPath: 'inset(50%)', pointerEvents: 'none' }); f.src = u.href; this.kokEl.insertBefore(f, this.tut);
      clearTimeout(this._acZ); this._acZ = setTimeout(() => { if (!this._acildi && !this._kapali) this._hata(new MaarifXHatasi('Oynatıcı açılamadı. Bağlantıyı ya da sitenin CSP frame-src iznini kontrol edin.', 'cerceve')); }, 20000);
    }
    _yolla(komut, deger, ek) { this.cer?.contentWindow?.postMessage({ source: 'maarifx-yerinde-ev', komut, deger, ...ek }, this.koken); }
    _hata(e) { this.durum.asama = 'hata'; this._haber(e.message, null, true); this._de('hata', e); }
    _olay(d) {
      if (!d || d.source !== 'maarifx-yerinde') return; const D = this.durum;
      switch (d.olay) {
        case 'acildi': this._acildi = true; if (!this.a.altyazi) this._yolla('altyazi', false); if (this.a.hiz) this._yolla('hiz', this.a.hiz); if (this.a.ses === false) this._yolla('ses', false); break;
        case 'olcu': this.olcu = d; this.yerlestir(); break;
        case 'ilerleme': if (D.asama !== 'hazir') { this._haber(d.yuzde >= 100 ? 'Hazır' : 'Çözüm hazırlanıyor…', d.yuzde); this._de('durum', { asama: 'hazirlaniyor', yuzde: d.yuzde }); } break;
        case 'hazir': D.asama = 'hazir'; this._haberSil(); for (const e of [this.cer, this._kartAcik && this.kart]) e && e.classList.add('acik'); this.tut.classList.toggle('acik', !!this._kartAcik); this.cer.style.pointerEvents = ''; this._de('hazir', this); if (this.a.otomatikOynat) this._yolla('baslat'); break;
        case 'durum': { const o = { ...D }; Object.assign(D, d); delete D.source; delete D.olay; if (D.oynuyor !== o.oynuyor) this._de(D.oynuyor ? 'oynat' : 'durdu', D); if (D.adim !== o.adim) this._de('adim', D); if (D.altyazi !== undefined && D.altyazi !== this.a.altyazi && o.altyazi !== undefined) { this.a.altyazi = D.altyazi; this.yerlestir(); } this._de('zaman', D); break; }
        case 'bitti': this._de('bitti', this); this._bittiCoz(this); if (this.a.bitince === 'kapat') this.kapat(); break;
        case 'cizimsiz': if (d.metin || !this._cizimsiz) { this._cizimsiz = true; this._haber(d.metin || 'Bu soru çizim gerektirmiyor, cevap metin olarak geliyor…', 100, !!d.metin); this._de('cizimsiz', { metin: d.metin }); } break;
        case 'cizimli': this._cizimsiz = false; break;
        case 'ipucu': case 'dokunus': this._de(d.olay, d); break;
        case 'baglandi': if (D.asama === 'hata') { D.asama = 'hazirlaniyor'; this._haber('Çözüm hazırlanıyor…'); } break;
        case 'menu': this._menu = d.kutu; this._kirp(); break;
        case 'kapat': this.kapat(); break;
        case 'gorsel': { const b = this._bekleyen.get(d.no); this._bekleyen.delete(d.no); if (b) d.blob ? b[0](d.blob) : b[1](new MaarifXHatasi(d.hata || 'Görsel üretilemedi', 'gorsel')); break; }
        case 'hata': this._yeniden = d.kalici ? null : () => { this._haber('Yeniden deneniyor…', 8); this._yolla('tekrar'); }; if (D.asama !== 'hazir' || d.kalici) this._hata(new MaarifXHatasi(d.mesaj, 'oynatici', { kalici: d.kalici })); break;
      }
    }

    // ─── Yerleşim: beyaz alan ve çubuk nereye? ───
    _yerGeri() { if (this._mrg !== null) { this.hedef.style.marginBottom = this._mrg; this._mrg = null; } }
    yerlestir() {
      if (this._kapali || !this.olcu) return; this._yerGeri(); this.kokEl.style.transform = this._tr = ''; const A = this.a, O = this.olcu, q = this._soruKutu(), t = O.tahta, ev = this.ev.getBoundingClientRect(); if (q.w < 2) return;
      const ek = (A.altyazi && (A.cubuk || t) ? ALTYAZI : 0) + (A.cubuk === true ? CUBUK : 0), govde = this.kap === document.body ? { left: 0, right: document.documentElement.clientWidth } : this.kap.getBoundingClientRect(), sinirEl = A.sinir && (typeof A.sinir === 'string' ? document.querySelector(A.sinir) : A.sinir), sb = sinirEl ? sinirEl.getBoundingClientRect() : govde, yuzey = !sinirEl && this._zemin.el && !/^(BODY|HTML)$/.test(this._zemin.el.tagName) ? this._zemin.el.getBoundingClientRect() : sb;   // yüzey = sorunun üstünde durduğu kâğıt
      const sol = Math.max(sb.left, yuzey.left, 0) - ev.left + KENAR, sag = Math.min(sb.right, yuzey.right, document.documentElement.clientWidth) - ev.left - KENAR, satir = w => t.satir * w / t.w, yuk = w => Math.round(w * t.h / t.w) + ek, enIdeal = t ? t.w * RAHAT / t.satir : 0, gor = window.innerHeight, sayfa = r => ({ x: r.x + ev.left, y: r.y + ev.top, w: r.w, h: r.h });
      let yer = null, kart = true, yuzen = false, it = false;
      if (t) {
        const enCok = Math.max(300, (gor * .92 - ek) * t.w / t.h), en = (bos, taban = 240) => Math.min(bos, Math.max(taban, Math.min(enIdeal, enCok)));                      // sayfaya sığan, rahat okunan en
        const aday = { sag: () => { const w = en(sag - q.x - q.w - ARA); return { x: q.x + q.w + ARA, y: q.y, w, h: yuk(w) }; }, sol: () => { const w = en(q.x - ARA - sol); return { x: q.x - ARA - w, y: q.y, w, h: yuk(w) }; }, alt: () => { const w = en(sag - sol, Math.min(q.w, sag - sol)); return { x: kis(q.x, sol, Math.max(sol, sag - w)), y: q.y + q.h + ARA, w, h: yuk(w) }; }, ust: () => { const w = en(sag - sol, Math.min(q.w, sag - sol)); return { x: kis(q.x, sol, Math.max(sol, sag - w)), y: q.y - ARA - yuk(w), w, h: yuk(w) }; } };
        const el = typeof A.tahta === 'string' && !aday[A.tahta] && A.tahta !== 'otomatik' ? document.querySelector(A.tahta) : A.tahta instanceof Element ? A.tahta : null;
        if (this._tasindi) { yer = { ...this._tasindi, x: q.x + this._tasindi.dx, y: q.y + this._tasindi.dy }; yer.h = yuk(yer.w); yuzen = true; }
        else if (el) { const r = el.getBoundingClientRect(), w = Math.min(r.width, r.height > ek + 80 ? (r.height - ek) * t.w / t.h : Infinity); yer = { x: r.left - ev.left, y: r.top - ev.top, w, h: yuk(w) }; kart = false; }
        else if (A.tahta && typeof A.tahta === 'object') { const w = A.tahta.w || en(sag - sol); yer = { x: q.x + (A.tahta.x || 0), y: q.y + (A.tahta.y || 0), w, h: yuk(w) }; yuzen = true; }
        else {
          // Her yönde büyükten küçüğe, soruya yakından uzağa: yandaki paragrafın ucu yüzünden boş duran yer kaçmasın
          const ad = aday[A.tahta] ? [A.tahta] : ['sag', 'alt', 'sol'], R = [];
          for (const k of [1, .86, .74, .64]) for (const a of ad) { const r = aday[a](), w = r.w * k, h = yuk(w), bos = a === 'sag' ? sag - r.x - w : a === 'sol' ? q.x - ARA - w - sol : 0; for (const o of bos > 24 ? [0, .35, .7, 1] : [0]) R.push({ x: a === 'sol' ? q.x - ARA - w - bos * o : r.x + (a === 'sag' ? bos * o : 0), y: a === 'ust' ? q.y - ARA - h : r.y, w, h }); }
          const Dl = doluluk(this.kap, this.hedef, this.ev, R.map(sayfa)), i = R.findIndex((r, i) => !Dl[i] && r.w > 200 && satir(r.w) >= OKUNUR && r.x >= sol - 1 && r.x + r.w <= sag + 1 && r.y + ev.top + window.scrollY > 0 && (!A.bolge || tuvalBos(this.hedef, sayfa(r))));
          if (i >= 0) { yer = R[i]; kart = false; }                                                      // boş yer var: notlar doğrudan sayfanın kâğıdına yazılır
          else { const a = aday[A.tahta] && A.tahta !== 'otomatik' ? A.tahta : 'alt'; yer = aday[a](); it = a === 'alt' && A.yerAc && !A.bolge; yuzen = !it; }   // yer yok: altına yer aç; açılamıyorsa üstte yüzen kart
        }
      }
      // Kâğıt: sayfa açık ve düz renkse o renk; değilse beyaz kart (koyu ya da desenli zeminde el yazısı okunmaz)
      const z = this._zemin, duz = !z.desenli && parlak(z.r) > .82; if (!duz) kart = true; const renk = /^(otomatik|cizgili|duz)$/.test(A.kagit) ? (!kart && duz ? `rgb(${z.r.slice(0, 3).join(',')})` : '#ffffff') : A.kagit, cizgi = A.kagit === 'cizgili' || (A.kagit === 'otomatik' && kart);
      const cEl = A.cubuk && A.cubuk !== true && (typeof A.cubuk === 'string' ? document.querySelector(A.cubuk) : A.cubuk); let tahta = null, alt = null, cubuk = null;
      if (yer) { const ser = kart ? SERIT : 0; yer.h += ser; tahta = { x: yer.x, y: yer.y + ser, w: yer.w, h: Math.round(yer.w * t.h / t.w) }; let y = tahta.y + tahta.h; if (A.altyazi) { alt = { x: yer.x, y, w: yer.w, h: ALTYAZI }; y += ALTYAZI; } if (A.cubuk === true) cubuk = { x: yer.x, y, w: yer.w, h: CUBUK }; }
      else { const w = kis(q.w, Math.min(280, sag - sol), 560), x = kis(q.x + (q.w - w) / 2, sol, Math.max(sol, sag - w)); let y = q.y + q.h + ARA; if (A.altyazi) { alt = { x, y, w, h: ALTYAZI }; y += ALTYAZI; } if (A.cubuk === true) cubuk = { x, y, w, h: CUBUK }; yer = alt || cubuk ? { x, y: q.y + q.h + ARA, w, h: ek } : null; kart = true; it = false; yuzen = !!yer && doluluk(this.kap, this.hedef, this.ev, [sayfa(yer)])[0]; if (yuzen && A.yerAc && !A.bolge) { it = true; yuzen = false; } }
      if (cEl) { const r = cEl.getBoundingClientRect(); cubuk = { x: r.left - ev.left, y: r.top - ev.top, w: r.width, h: Math.max(36, r.height) }; }
      if (it && yer) { this._mrg = this.hedef.style.marginBottom; this.hedef.style.marginBottom = (parseFloat(getComputedStyle(this.hedef).marginBottom) || 0) + yer.h + ARA * 2 + 'px'; const y2 = this._soruKutu(), dy = y2.y - q.y; if (Math.abs(dy) > .5) { q.y += dy; for (const r of [tahta, alt, cubuk, yer]) if (r) r.y += dy; } }   // yer açılınca soru da kaymış olabilir (dikey ortalı kap)
      // Açı düzeltilmiş / kırpılmış fotoğraf sayfadakiyle örtüşmez → soru da çizimle birlikte basılır
      const o1 = O.foto.w / O.foto.h, o2 = q.w / q.h, fotoCiz = Math.abs(o1 / o2 - 1) > .02, s = fotoCiz ? (o1 > o2 ? { x: q.x, w: q.w, h: q.w / o1, y: q.y + (q.h - q.w / o1) / 2 } : { y: q.y, h: q.h, w: q.h * o1, x: q.x + (q.w - q.h * o1) / 2 }) : q;
      const H = [q, tahta, alt, cubuk].filter(Boolean), x0 = Math.floor(Math.min(...H.map(r => r.x))), y0 = Math.floor(Math.min(...H.map(r => r.y))), x1 = Math.ceil(Math.max(...H.map(r => r.x + r.w))), y1 = Math.ceil(Math.max(...H.map(r => r.y + r.h))), ic = r => r && { x: r.x - x0, y: r.y - y0, w: r.w, h: r.h };
      this._soru = q; this._sonD = 1; this._yer = yer; this._kartAcik = kart && !!yer; this._ofs = { x: x0, y: y0 }; this._kutular = [ic(q), yer && ic(yer), cEl && ic(cubuk)].filter(Boolean); this.duzen = { soru: q, tahta, altyazi: alt, cubuk, kart: this._kartAcik, yerAcildi: it };
      Object.assign(this.cer.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); this._kirp(); const k = this.kart; if (yer) Object.assign(k.style, { left: yer.x - 1 + 'px', top: yer.y - 1 + 'px', width: yer.w + 2 + 'px', height: yer.h + 2 + 'px' }); const hz = this.durum.asama === 'hazir'; k.classList.toggle('acik', hz && this._kartAcik); k.classList.toggle('yuzen', yuzen); this.tut.classList.toggle('acik', hz && this._kartAcik && !!tahta); if (yer) Object.assign(this.tut.style, { left: yer.x + yer.w / 2 - 40 + 'px', top: yer.y - 1 + 'px', width: '80px' });
      this._yolla('yerlesim', { w: x1 - x0, h: y1 - y0, soru: ic(s), tahta: ic(tahta), altyazi: ic(alt), cubuk: ic(cubuk), kagit: { renk, cizgi }, fotoCiz, tema: this.ev.classList.contains('koyu') ? 'koyu' : 'acik' });
    }
    // Çerçeve yalnız soru + not + çubuk kadar görünür ve tıklanır; aradaki sayfa ev sahibinde kalır
    _kirp() { if (!this.cer || !this._kutular) return; const yol = ({ x, y, w, h }, r) => { r = Math.min(r, w / 2, h / 2); return `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}z`; }; this.cer.style.clipPath = `path("${this._kutular.map((k, i) => yol(k, i === 1 && this._kartAcik ? 11 : 0)).join('')}${this._menu ? yol(this._menu, 8) : ''}")`; }
    _surukle() {
      const T = this.tut, tasi = (dx, dy) => { const y = this._yer, q = this._soru; this._tasindi = { w: y.w, dx: y.x - q.x + dx, dy: y.y - q.y + dy }; this.yerlestir(); };
      T.addEventListener('pointerdown', e => { const x = e.clientX, y = e.clientY; e.preventDefault(); T.setPointerCapture(e.pointerId); const k = this.kart, g = e2 => { k.style.transform = T.style.transform = `translate(${e2.clientX - x}px,${e2.clientY - y}px)`; k.classList.add('yuzen'); this.cer.style.opacity = .35; }, b = e2 => { T.removeEventListener('pointermove', g); T.removeEventListener('pointerup', b); T.removeEventListener('pointercancel', b); k.style.transform = T.style.transform = ''; this.cer.style.opacity = ''; const dx = e2.clientX - x, dy = e2.clientY - y; if (e2.type === 'pointerup' && Math.hypot(dx, dy) > 4) tasi(dx, dy); }; T.addEventListener('pointermove', g); T.addEventListener('pointerup', b); T.addEventListener('pointercancel', b); });
      T.addEventListener('keydown', e => { const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (d) { e.preventDefault(); tasi(...d); } });
    }
  }
  const acik = new Map();
  /** Soruyu gönder, çözümü sorunun üstünde canlı çiz. */
  function coz(a) { if (!SAYFA) throw new Error('MaarifXYerinde yalnız tarayıcıda çalışır'); const c = new Cozum(a); acik.get(c.hedef)?.kapat(); acik.set(c.hedef, c); c.baslat(); return c; }
  /** Daha önce çözülmüş soruyu (inline_url / live_url / view_url) sorunun üstünde göster. */
  function goster(a) { if (!a?.url) throw new MaarifXHatasi('url verin', 'ayar'); return coz(a); }
  return { coz, goster, kapatHepsi: () => [...acik.values()].forEach(c => c.kapat()), MaarifXHatasi, surum: '2.0.0' };
});
