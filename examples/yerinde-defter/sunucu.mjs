// Yerinde çözüm örneği: bağımlılık yok, Node 18+.
//   MAARIFX_API_KEY=mfx_req_... node sunucu.mjs   →  http://localhost:3000
// API anahtarı yalnız burada durur; tarayıcı /api/coz'a fotoğrafı yollar, izleme adresini alır.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const ANAHTAR = process.env.MAARIFX_API_KEY, TABAN = process.env.MAARIFX_BASE_URL || 'https://api2.ogretimsayfam.com', PORT = process.env.PORT || 3000;
if (!ANAHTAR) { console.error('MAARIFX_API_KEY tanımlı değil'); process.exit(1); }
const DOSYA = { '/': ['index.html', 'text/html; charset=utf-8'], '/maarifx-yerinde.js': ['../../sdk/js/maarifx-yerinde.js', 'text/javascript; charset=utf-8'] };
const json = (res, kod, veri) => res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(veri));

createServer(async (req, res) => {
  try {
    if (req.method === 'POST' && req.url === '/api/coz') {
      // Gerçek uygulamada önce kullanıcınızın oturumunu ve hakkını burada denetleyin.
      const parca = []; let boy = 0;
      for await (const p of req) { boy += p.length; if (boy > 20e6) return json(res, 413, { error: 'Görsel çok büyük' }); parca.push(p); }
      const gelen = await new Response(Buffer.concat(parca), { headers: { 'Content-Type': req.headers['content-type'] || '' } }).formData();
      const form = new FormData();
      form.append('image', gelen.get('image'), 'soru.png');
      form.append('classLevel', gelen.get('classLevel') || 'TYT');
      form.append('text', gelen.get('text') || '');
      form.append('draw_on_image', 'true');
      form.append('async', 'true');           // hemen döner; çözüm çizilirken izlenir
      const r = await fetch(`${TABAN}/v1/solve`, { method: 'POST', headers: { 'X-API-Key': ANAHTAR }, body: form });
      const y = await r.json().catch(() => ({}));
      return json(res, r.status, r.ok ? { requestId: y.requestId, inline_url: y.inline_url } : { error: y.error || 'Çözüm başlatılamadı' });
    }
    const d = DOSYA[req.url.split('?')[0]];
    if (!d) return json(res, 404, { error: 'Yok' });
    let govde = await readFile(new URL(d[0], import.meta.url));
    if (req.url === '/') govde = govde.toString().replace('__TABAN__', TABAN);
    res.writeHead(200, { 'Content-Type': d[1] }).end(govde);
  } catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { error: 'Sunucu hatası' }); }
}).listen(PORT, () => console.log(`Defter: http://localhost:${PORT}`));
