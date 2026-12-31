# MaarifX API ve SDK 2.0

Soru fotoğrafını gönderin; MaarifX soruyu çözer, çözümü fotoğrafın üstünde adım adım çizer ve sesli anlatır.

<p align="center"><img src="docs/2027.svg" alt="2018-2026 arasındaki yıllar çarpanlarına ayrılıp çiziliyor, 2027 asal olduğu için daire içine alınıyor" width="720"></p>
<p align="center"><sub>2027, 2017'den beri ilk asal yıl. Mutlu yıllar.</sub></p>

**Adres:** `https://api2.ogretimsayfam.com` · **Anahtar:** MaarifX yönetim panelinden alınır

| Klasör | Ne işe yarar |
|---|---|
| [`sdk/js`](sdk/js) | **Yerinde çözüm:** çözüm yeni ekranda değil, sayfanızdaki sorunun üstünde çizilir |
| [`sdk/python`](sdk/python) | Sunucu tarafı için Python SDK (senkron ve async) |
| [`examples/yerinde-defter`](examples/yerinde-defter) | Not defteri örneği, bağımlılıksız (Node 18+) |
| [`examples/backend-node`](examples/backend-node), [`examples/backend-python`](examples/backend-python) | Alt kullanıcılı dağıtıcı sunucu |
| [`examples/flutter-app`](examples/flutter-app), [`examples/frontend-html`](examples/frontend-html) | Mobil uygulama ve tek dosyalık deneme sayfası |

> API anahtarı yalnız sunucunuzda durur. Tarayıcıya ya da mobil uygulamaya koymayın.

## Çözümü göstermenin üç yolu

| | Alan | Kullanıcı ne görür |
|---|---|---|
| **Yerinde** | `inline_url` + `maarifx-yerinde.js` | Kendi sayfanızdaki sorunun üstüne çizilir, notlar boş yere yazılır |
| **Tam ekran** | `live_url` (çözülürken), `view_url` (bitince) | MaarifX oynatıcısı; iframe ya da WebView içinde açın |
| **Metin** | `draw_on_image=false` | Düz metin, istenirse token token. **Şu an kapalı**, `502` döner |

## Yerinde çözüm

Defter, test ya da soru bankası sayfanızda soru zaten duruyorsa kullanıcıyı başka ekrana götürmeyin.

**1. Sunucunuz** fotoğrafı MaarifX'e iletir ve izleme adresini döner:

```js
app.post('/api/coz', upload.single('image'), async (req, res) => {
  const form = new FormData();
  form.append('image', new Blob([req.file.buffer]), 'soru.png');
  form.append('classLevel', req.body.classLevel);
  form.append('draw_on_image', 'true');
  form.append('async', 'true');                       // hemen döner
  const r = await fetch('https://api2.ogretimsayfam.com/v1/solve', { method: 'POST', headers: { 'X-API-Key': process.env.MAARIFX_API_KEY }, body: form });
  res.status(r.status).json(await r.json());          // { requestId, inline_url, live_url }
});
```

**2. Sayfanız** soruyu gösterir:

```html
<img id="soru" src="soru.png">
<button id="coz">Çöz</button>
<script src="https://api2.ogretimsayfam.com/public/sdk/maarifx-yerinde.js"></script>
<script>
  coz.onclick = () => MaarifXYerinde.coz({ hedef: '#soru', istek: '/api/coz', sinif: 'TYT' });
</script>
```

Daha önce çözülmüş soru için `MaarifXYerinde.goster({ hedef: '#soru', url: view_url })`.

### Notlar ve çubuk nereye gider?

`tahta: 'otomatik'` iken sırayla denenir:

1. Sorunun **sağı, altı, solu** boşsa notlar doğrudan sayfanızın kâğıdına yazılır (kâğıt rengi sayfadan alınır).
2. Boş yer yoksa sorunun altına yer açılır, alttaki içerik aşağı iner. Kapatınca sayfa eski hâline döner.
3. `yerAc: false` ise notlar sayfanın üstünde yüzen, tutup taşınabilen bir kartta açılır.

Oynatma çubuğu her zaman notların altındadır; not yoksa sorunun altındadır. Çizim, soru ile notlar arasındaki alanı kapatmaz: orası tıklanabilir kalır.

| Seçenek | Varsayılan | Açıklama |
|---|---|---|
| `hedef` | zorunlu | Soru öğesi ya da seçicisi (`img`, `canvas`, başka öğe) |
| `istek` | zorunlu | Sunucunuzdaki adres ya da `async ({ gorsel, sinif, metin, signal }) => yanıt` |
| `sinif`, `metin`, `basliklar` | | Adrese gönderilen `classLevel`, `text` ve ek başlıklar |
| `bolge` | | `{x, y, w, h}`: hedefin yalnız bu parçası soru. Tek büyük tuval kullanan defterler için |
| `gorsel` | | Soru LaTeX ya da metinse görüntüsünü veren işlev. Sayfada `html-to-image` ya da `html2canvas` varsa kendiliğinden kullanılır |
| `tahta` | `'otomatik'` | `'sag'`, `'sol'`, `'alt'`, `'ust'`, bir öğe ya da soruya göre `{x, y, w}` |
| `cubuk` | `true` | `false`: kendi çubuğunuzu yapın. Öğe: çubuk orada durur |
| `altyazi`, `ses`, `hiz` | `true`, `true`, `1` | |
| `yerAc`, `sinir` | `true` | Yer açma izni; notların taşmayacağı öğe |
| `kagit`, `tema` | `'otomatik'` | `'cizgili'`, `'duz'` ya da renk; `'acik'`, `'koyu'` |
| `otomatikOynat`, `bitince`, `zIndex` | `true`, `'kalsin'`, `1000` | `bitince: 'kapat'` çözüm bitince kaldırır |

```js
const c = MaarifXYerinde.coz({ ... });
c.on('adim', d => console.log(d.adim, '/', d.adimSayisi));   // hazir oynat durdu adim zaman bitti cizimsiz ipucu dokunus hata kapandi
c.duraklat(); c.oynat(); c.git(30000); c.adim(3); c.hiz(1.5); c.ses(false); c.kapat();
const notlar = await c.gorsel('tahta');          // PNG: 'tahta', 'soru', 'soru+isaret'. Defterinize ekleyebilirsiniz
```

- **Ses:** Safari, çerçevenin içine dokunulmadan ses açmaz. Bu durumda çubukta "Çözümü izle" düğmesi görünür ve `dokunus` olayı gelir.
- **CSP:** `script-src` ve `frame-src` için `https://api2.ogretimsayfam.com` izni verin.
- **Başka sitedeki görsel:** CORS izni yoksa okunamaz; `gorsel` ile `Blob` verin.
- **Çizimsiz cevap:** Soru çizim gerektirmiyorsa `cizimsiz` olayı metni getirir.
- **Paketleyici:** `import MaarifXYerinde from './sdk/js/maarifx-yerinde.mjs'`. TypeScript tanımları yanındadır.

## Python

```bash
pip install "git+https://github.com/karahayri1324/MaariFxAPI-SDK.git#subdirectory=sdk/python"
```

```python
from maarifx import MaarifX, RateLimitError

client = MaarifX(api_key="mfx_req_...")            # ya da MAARIFX_API_KEY ortam değişkeni

cozum = client.solve("soru.png", class_level="TYT")   # bitince döner
print(cozum.view_url or cozum.text)

is_ = client.start("soru.png", class_level="TYT")     # hemen döner
print(is_.inline_url)                                 # tarayıcıya verin
print(client.get_solve(is_.request_id).status)        # processing, completed, failed

for olay in client.solve_stream("soru.png", class_level="TYT"):   # ilerlemeyi izle
    if olay.type == "complete":
        print(olay.view_url)
```

`AsyncMaarifX` aynı yöntemleri `await` ile sunar. Hatalar `MaarifXError`'dan türer: `ValidationError`, `AuthenticationError`, `InsufficientBalanceError`, `PermissionDeniedError`, `NotFoundError`, `ConflictError`, `RateLimitError`, `ProcessingError`, `TimeoutError`.

## Anahtar türleri

| | `mfx_req_...` | `mfx_auth_...` |
|---|---|---|
| Kime göre | Tek uygulama | Çok öğrencili platform |
| Hak | Toplam soru hakkı ya da bakiye | Toplam soru hakkı ya da sınırsız |
| Sınır | Günlük ve aylık | Ayrıca öğrenci başına günlük |
| Ek başlık | | `X-Sub-User-Token: usr_...` |

`mfx_auth_` anahtarında her öğrenci için bir kez `POST /v1/users/register` çağırın ve dönen `token`'ı saklayın; bir daha gösterilmez.

## Uçlar

Her istekte `X-API-Key` başlığı gerekir. Hata yanıtı: `{ "error": "..." }`.

### `POST /v1/solve` (multipart/form-data)

| Alan | Varsayılan | Açıklama |
|---|---|---|
| `image` | zorunlu | PNG, JPG ya da WebP; en çok 20 MB |
| `classLevel` | | `8`, `9`, `10`, `TYT`, `AYT`, `TYT/AYT`. `draw_on_image=true` iken zorunlu |
| `draw_on_image` | `false` | `true`: çizimli ve sesli çözüm. Metin modu şu an kapalı olduğundan `true` gönderin |
| `async` | `false` | `true`: hemen `202` döner, çözüm arkada sürer |
| `stream` | `true` | `false`: bitince tek JSON (en çok 180 sn) |
| `text`, `detailLevel` | `""`, `3` | Ek yönerge; ayrıntı 1-5 |
| `model` | `3.0` | `3.0-max` yalnız çizimde geçerlidir, kapalıysa `3.0` kullanılır |
| `samimiyet`, `studentIntro` | | Üslup 1-4; öğrencinin kısa tanıtımı |

```jsonc
// async=true → 202
{ "requestId": "…", "status": "processing", "live_url": "…", "inline_url": "…" }
// stream=false → 200
{ "requestId": "…", "status": "completed", "drawn": true, "view_url": "…", "inline_url": "…", "subject": "Matematik", "usage": { "input_tokens": 1500, "output_tokens": 3200 } }
```

`drawn: false` ise model çizim yapmamıştır; cevap `text` alanındadır.

**Olaylar** (`stream=true`, SSE):

| Olay | Veri |
|---|---|
| `accepted` | `requestId`; çizimde `live_url`, `inline_url` |
| `status` | `message`: `classifying` (`subject`), `progress` (`percent`), `rendering` (`step`) |
| `token`, `thinking`, `thinking_done` | Yalnız metin çözümde |
| `complete` | `stream=false` yanıtıyla aynı alanlar |
| `error` | `message` |

15 saniyede bir `: heartbeat` satırı gelir, yok sayın.

### Öteki uçlar

| Uç | Ne yapar |
|---|---|
| `GET /v1/solve/:requestId` | Durum ve sonuç: `processing`, `completed`, `failed`. Metin sonucu 1 saat saklanır |
| `GET /v1/view/:requestId` | İzleme adresini yeniler. Adresler 1 saat geçerlidir |
| `GET /v1/usage` | Bugün, bu ay, sınırlar; `questions: { limit, used, remaining }` (`limit: null` sınırsız). Çözülemeyen soru haktan düşmez |
| `POST /v1/users/register` | `{ external_id, display_name?, email? }` → `201 { sub_user_id, token, daily_limit }` |
| `POST /v1/users/verify` | `{ token }` → `{ valid, external_id, display_name }` |
| `GET /v1/users`, `DELETE /v1/users/:externalId` | Listeler; kapatır (silmez) |

### Hata kodları

`400` hatalı alan · `401` anahtar ya da jeton geçersiz · `402` soru hakkı ya da bakiye bitti · `403` anahtar ya da kullanıcı kapalı · `404` bulunamadı · `409` `external_id` kayıtlı · `429` sınır doldu · `500` çözüm tamamlanamadı · `502` çözüm sunucusuna ulaşılamadı ya da istenen mod kapalı

## 1.x'ten geçiş

- Sınıflar `7`-`11` değil, `8`, `9`, `10`, `TYT`, `AYT`, `TYT/AYT`.
- Python paketi artık `pip` ile kurulur; 1.x'te eksik dosya yüzünden kurulmuyordu.
- `detail_level` sunucuya ulaşıyor, `get_view_url` çalışan adres döndürüyor, akış modunda hatalar doğru türde geliyor.
- Yeni: yerinde çözüm, `async=true`, `live_url`, `inline_url`, `GET /v1/solve/:requestId`.
