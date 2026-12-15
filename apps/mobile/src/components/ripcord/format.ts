/**
 * Display formatting for financial values. Display-only: nothing here feeds a calculation.
 * Conventions:
 *  - `—` means missing/unavailable. Zero is always printed as a number, never as `—`.
 *  - Negative values use a true minus sign (U+2212) placed before the currency symbol: −$2,440.00.
 *  - Intl formatters are hoisted (vercel-react-native-skills: js-hoist-intl).
 */

type Num = string | number | null | undefined;
const MINUS = '−';

const usd2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
// Hand-rolled compact notation: Hermes' Intl does not reliably support `notation: 'compact'` on Android.
const compact = {
  format(a: number): string {
    const units: [number, string][] = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (const [base, suffix] of units) {
      if (a >= base) {
        const scaled = a / base;
        return `${scaled >= 100 ? Math.round(scaled) : Number(scaled.toFixed(1))}${suffix}`;
      }
    }
    return usd0.format(a);
  },
};
const amount4 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 });
const amount2 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function toNum(v: Num): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}
const sign = (n: number) => (n < 0 ? MINUS : '');

/** $24,850.00 · −$2,440.00 · — */
export function money(v: Num): string {
  const n = toNum(v);
  return n == null ? '—' : `${sign(n)}$${usd2.format(Math.abs(n))}`;
}

/** Token amount with exactly 2 decimals and no currency symbol, e.g. `3,950.40` (pair with a ticker: "3,950.40 USDC"). */
export function units2(v: Num): string {
  const n = toNum(v);
  return n == null ? '—' : `${sign(n)}${usd2.format(Math.abs(n))}`;
}

/** Like money() but always signed: +$12.00 / −$850.00. */
export function signedMoney(v: Num): string {
  const n = toNum(v);
  if (n == null) return '—';
  return `${n > 0 ? '+' : sign(n)}$${usd2.format(Math.abs(n))}`;
}

/** Whole dollars: $24,850 */
export function money0(v: Num): string {
  const n = toNum(v);
  return n == null ? '—' : `${sign(n)}$${usd0.format(Math.abs(n))}`;
}

/** Compact dollars for depth/volume: $182.3K, $1.2M. Values under $10k keep whole dollars. */
export function moneyCompact(v: Num): string {
  const n = toNum(v);
  if (n == null) return '—';
  const a = Math.abs(n);
  return `${sign(n)}$${a < 10_000 ? usd0.format(a) : compact.format(a)}`;
}

/**
 * Unit price with precision that scales with magnitude, so sub-cent tokens never round to $0.00.
 * $142.38 · $0.8124 · $0.00001942
 */
export function priceUsd(v: Num): string {
  const n = toNum(v);
  if (n == null) return '—';
  const a = Math.abs(n);
  if (a === 0) return '$0.00';
  if (a >= 1) return `${sign(n)}$${usd2.format(a)}`;
  const decimals = Math.min(10, Math.max(4, -Math.floor(Math.log10(a)) + 3));
  return `${sign(n)}$${a.toFixed(decimals)}`;
}

/** Percent with one decimal: +4.2% · −17.7% · 0.0% */
export function pct(v: Num, signed = true, digits = 1): string {
  const n = toNum(v);
  if (n == null) return '—';
  const body = Math.abs(n).toFixed(digits);
  if (n < 0 && Number(body) !== 0) return `${MINUS}${body}%`;
  return `${signed && n > 0 && Number(body) !== 0 ? '+' : ''}${body}%`;
}

/** Token amount, compacted above one million: 42.5 · 1,180 · 2.47B */
export function tokenAmount(v: Num): string {
  const n = toNum(v);
  if (n == null) return '—';
  const a = Math.abs(n);
  if (a >= 1_000_000) return `${sign(n)}${compact.format(a)}`;
  return `${sign(n)}${(a >= 1 ? amount2 : amount4).format(a)}`;
}

/** Raw integer string -> UI decimal string. String math only; no float touches the value. */
export function formatRaw(raw: string, decimals: number): string {
  if (!/^[0-9]+$/.test(raw)) return '—';
  const padded = raw.padStart(decimals + 1, '0');
  const wholeRaw = decimals === 0 ? padded : padded.slice(0, padded.length - decimals);
  const whole = wholeRaw.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = decimals === 0 ? '' : `.${padded.slice(padded.length - decimals).replace(/0+$/, '')}`;
  return `${whole}${frac.replace(/\.$/, '')}`;
}
