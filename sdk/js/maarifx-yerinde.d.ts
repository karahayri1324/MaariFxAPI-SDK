export interface Kutu { x: number; y: number; w: number; h: number }
export type Sinif = '8' | '9' | '10' | 'TYT' | 'AYT' | 'TYT/AYT';
export interface Yanit { inline_url?: string; live_url?: string; view_url?: string; requestId?: string }
export interface Secenekler {
  /** Sayfadaki soru: img, canvas ya da başka bir öğe (veya CSS seçicisi). */
  hedef: Element | string;
  /** Kendi sunucunuzdaki adres ya da işlev. API anahtarı tarayıcıya konmaz. */
  istek?: string | ((s: { gorsel: Blob; sinif?: Sinif; metin: string; signal: AbortSignal }) => Promise<Yanit | string>);
  /** Daha önce çözülmüş sorunun adresi (goster). */
  url?: string;
  sinif?: Sinif;
  metin?: string;
  basliklar?: Record<string, string>;
  /** hedefin yalnız bu parçası soru (hedefe göre CSS px). Tek büyük tuval kullanan defterler için. */
  bolge?: Kutu;
  /** Görsel olmayan sorular (LaTeX, metin) için görüntüyü siz verin. */
  gorsel?: Blob | HTMLCanvasElement | string | ((hedef: Element) => Blob | HTMLCanvasElement | string | Promise<Blob | HTMLCanvasElement | string>);
  /** Beyaz alanın yeri. 'otomatik': boş yeri bulur. Nesne: soruya göre kayma. */
  tahta?: 'otomatik' | 'sag' | 'sol' | 'alt' | 'ust' | string | Element | { x?: number; y?: number; w?: number };
  /** true: notların altında. Öğe: sizin verdiğiniz yerde. false: kendi çubuğunuzu yapın. */
  cubuk?: boolean | string | Element;
  altyazi?: boolean;
  /** Boş yer yoksa sorunun altındaki içeriği aşağı iter. false: notlar yüzen kartta açılır. */
  yerAc?: boolean;
  /** 'otomatik', 'cizgili', 'duz' ya da CSS rengi. */
  kagit?: string;
  tema?: 'otomatik' | 'acik' | 'koyu';
  /** Notların taşmayacağı öğe. */
  sinir?: Element | string;
  otomatikOynat?: boolean;
  ses?: boolean;
  hiz?: number;
  bitince?: 'kalsin' | 'kapat';
  zIndex?: number;
  taban?: string;
}
export interface Durum { asama: 'basliyor' | 'hazirlaniyor' | 'hazir' | 'hata'; oynuyor: boolean; zaman: number; sure: number; adim: number; adimSayisi: number; hiz?: number; sessiz?: boolean; altyazi?: boolean }
export class MaarifXHatasi extends Error { kod: 'hedef' | 'gorsel' | 'ayar' | 'istek' | 'ag' | 'cerceve' | 'oynatici' | 'zaman'; durum?: number }
export interface Cozum {
  readonly durum: Durum;
  /** Çözüm sonuna kadar izlenince ya da kapanınca tamamlanır. */
  readonly bitti: Promise<Cozum>;
  oynat(): void; duraklat(): void; git(ms: number): void; adim(n: number): void; hiz(x: number): void; ses(acik: boolean): void; altyazi(acik: boolean): void;
  /** Sayfanız yeniden dizildiyse çağırın (taşıma ve boyut değişimi kendiliğinden izlenir). */
  yerlestir(): void;
  /** Çizimin PNG'si: notlar, yalnız işaretler ya da soruyla birlikte. */
  gorsel(bolge?: 'tahta' | 'soru' | 'soru+isaret'): Promise<Blob>;
  kapat(): void;
  on(olay: 'zaman' | 'adim' | 'oynat' | 'durdu', f: (d: Durum, c: Cozum) => void): this;
  on(olay: 'hazir' | 'bitti' | 'kapandi' | 'dokunus', f: (d: unknown, c: Cozum) => void): this;
  on(olay: 'durum', f: (d: { asama: string; yuzde: number }, c: Cozum) => void): this;
  on(olay: 'cizimsiz', f: (d: { metin: string }, c: Cozum) => void): this;
  on(olay: 'ipucu', f: (d: { soru: string; ipucu: string }, c: Cozum) => void): this;
  on(olay: 'hata', f: (e: MaarifXHatasi, c: Cozum) => void): this;
  off(olay: string, f: Function): this;
}
export function coz(s: Secenekler): Cozum;
export function goster(s: Secenekler & { url: string }): Cozum;
export function kapatHepsi(): void;
export const surum: string;
declare const M: { coz: typeof coz; goster: typeof goster; kapatHepsi: typeof kapatHepsi; MaarifXHatasi: typeof MaarifXHatasi; surum: string };
export default M;
declare global { interface Window { MaarifXYerinde: typeof M } }
