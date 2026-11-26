/**
 * Das Feld lesen: Geburtstage, Nationen, Ausfälle – alles aus den eigenen Daten.
 */
import type { Entry, Rider } from './types';
import { ageOn } from './center';

/** ISO-3166-Länderkürzel (wie in den PCS-Flaggen) → IOC-Kürzel, wie im Radsport üblich. */
const IOC: Record<string, string> = {
  ch: 'SUI', de: 'GER', at: 'AUT', fr: 'FRA', it: 'ITA', es: 'ESP', pt: 'POR', be: 'BEL', nl: 'NED', lu: 'LUX', gb: 'GBR', ie: 'IRL',
  dk: 'DEN', no: 'NOR', se: 'SWE', fi: 'FIN', is: 'ISL', ee: 'EST', lv: 'LAT', lt: 'LTU', pl: 'POL', cz: 'CZE', sk: 'SVK', si: 'SLO',
  hr: 'CRO', ba: 'BIH', rs: 'SRB', me: 'MNE', mk: 'MKD', al: 'ALB', gr: 'GRE', bg: 'BUL', ro: 'ROU', md: 'MDA', ua: 'UKR', by: 'BLR',
  ru: 'RUS', hu: 'HUN', tr: 'TUR', cy: 'CYP', mt: 'MLT', li: 'LIE', mc: 'MON', sm: 'SMR', ad: 'AND', il: 'ISR', kz: 'KAZ', uz: 'UZB',
  us: 'USA', ca: 'CAN', mx: 'MEX', co: 'COL', ec: 'ECU', ve: 'VEN', pe: 'PER', bo: 'BOL', cl: 'CHI', ar: 'ARG', uy: 'URU', br: 'BRA',
  cr: 'CRC', gt: 'GUA', pa: 'PAN', cu: 'CUB', au: 'AUS', nz: 'NZL', za: 'RSA', er: 'ERI', et: 'ETH', rw: 'RWA', ug: 'UGA', ke: 'KEN',
  ma: 'MAR', dz: 'ALG', tn: 'TUN', eg: 'EGY', jp: 'JPN', cn: 'CHN', kr: 'KOR', tw: 'TPE', hk: 'HKG', th: 'THA', my: 'MAS', id: 'INA',
  ph: 'PHI', vn: 'VIE', in: 'IND', ir: 'IRI', ae: 'UAE', sa: 'KSA', bh: 'BRN', qa: 'QAT', mn: 'MGL', sg: 'SGP',
};
export const iocFromIso = (code?: string) => (code ? IOC[code.toLowerCase()] ?? code.toUpperCase() : undefined);

/** Nation eines Startlisten-Eintrags: Profil zuerst, sonst aus der Startliste. */
export const entryNation = (e: Entry, r?: Rider) => (r?.nation || e.nation || undefined)?.toUpperCase();

/** Nationen im Feld, meiste zuerst (nur Fahrer im Rennen). */
export function nationsInField(entries: Entry[], riders: Map<string, Rider>): { nation: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of entries) {
    if (e.status !== 'aktiv') continue;
    const n = entryNation(e, e.riderId ? riders.get(e.riderId) : undefined);
    if (n) m.set(n, (m.get(n) ?? 0) + 1);
  }
  return [...m].map(([nation, count]) => ({ nation, count })).sort((a, b) => b.count - a.count || a.nation.localeCompare(b.nation));
}

const addDays = (iso: string, d: number) => new Date(new Date(iso + 'T12:00:00Z').getTime() + d * 86_400_000).toISOString().slice(0, 10);

/** Geburtstage im Feld am Renntag (und am Folgetag, zur Vorbereitung). */
export function birthdays(entries: Entry[], riders: Map<string, Rider>, day: string): { entry: Entry; rider: Rider; age: number; when: 'heute' | 'morgen' }[] {
  const out: { entry: Entry; rider: Rider; age: number; when: 'heute' | 'morgen' }[] = [];
  const md = (iso: string) => iso.slice(5, 10);
  const tomorrow = addDays(day, 1);
  for (const e of entries) {
    const r = e.riderId ? riders.get(e.riderId) : undefined;
    if (!r?.birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(r.birthDate) || e.status !== 'aktiv') continue;
    if (md(r.birthDate) === md(day)) out.push({ entry: e, rider: r, age: ageOn(r.birthDate, day)!, when: 'heute' });
    else if (md(r.birthDate) === md(tomorrow)) out.push({ entry: e, rider: r, age: ageOn(r.birthDate, tomorrow)!, when: 'morgen' });
  }
  return out.sort((a, b) => (a.when === b.when ? 0 : a.when === 'heute' ? -1 : 1));
}
