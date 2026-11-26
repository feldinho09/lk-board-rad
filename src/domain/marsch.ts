/**
 * Marschtabelle des Veranstalters (Durchfahrtszeiten je Schnitt) einfügen.
 * Typischer Aufbau (Tab-getrennt aus PDF/Excel kopiert):
 *   km parcourus | km à parcourir | Localité | 46 km/h | 44 km/h | 42 km/h
 * Spalten werden über ihren Inhalt erkannt; die Kopfzeile liefert die Überschriften der Zeiten.
 */
import { db, alive, mutate, newRecord } from '../db/db';
import type { GeoKind, GeoPoint, Stage, Versioned } from './types';
import { normalize } from './text';
import { placeName } from './geo';
import { updateStage } from './center';

type New<T> = Omit<T, keyof Versioned>;

export interface MarschRow { km: number; name: string; times: string[]; kind: GeoKind }
export interface MarschTable { rows: MarschRow[]; heads: string[]; warnings: string[] }

const TIME = /^(\d{1,2})\s*[:h.]\s*(\d{2})(?:\s*[:.]\s*\d{2})?$/i;
const NUM = /^\d{1,3}(?:[.,]\d{1,3})?$/;
const normTime = (s: string) => { const m = s.trim().match(TIME); return m && Number(m[1]) < 24 && Number(m[2]) < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined; };
const num = (s: string) => Number(s.trim().replace(',', '.'));

/** Art aus dem Ortstext (Bergwertung, Sprint, Verpflegung). */
export function marschKind(name: string): GeoKind {
  const n = name.toLowerCase();
  if (/\b(côte|cote|col|mont[ée]e|alto|puerto|salita|passo|gpm|kom|bergwertung|anstieg|climb|berg\b)/.test(n)) return 'anstieg';
  if (/\b(sprint|intermédiaire|intermediaire|traguardo|meta volante|zwischensprint)/.test(n)) return 'sprint';
  if (/\b(ravitaillement|ravito|verpflegung|feed|rifornimento|avituallamiento)/.test(n)) return 'verpflegung';
  return 'ort';
}

export function parseMarschtabelle(text: string, lengthKm?: number): MarschTable {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const split = (l: string) => (l.includes('\t') ? l.split('\t') : l.split(/\s{2,}|;/)).map((c) => c.trim());
  const table = lines.map(split);
  const warnings: string[] = [];
  // Datenzeilen: mindestens eine Zeit oder eine Zahl
  const isData = (r: string[]) => r.some((c) => normTime(c)) || r.filter((c) => NUM.test(c)).length >= 1 && r.some((c) => /\p{L}/u.test(c));
  const data = table.filter(isData);
  const header = table.find((r) => !isData(r) && r.filter((c) => c).length >= 2);
  if (!data.length) return { rows: [], heads: [], warnings: ['Keine Zeilen mit km oder Zeiten erkannt.'] };
  const width = Math.max(...data.map((r) => r.length));
  const col = (i: number) => data.map((r) => r[i] ?? '');
  const share = (i: number, f: (c: string) => boolean) => col(i).filter((c) => c && f(c)).length / data.length;
  const timeCols: number[] = [], numCols: number[] = [], textCols: number[] = [];
  for (let i = 0; i < width; i++) {
    if (share(i, (c) => !!normTime(c)) >= 0.5) timeCols.push(i);
    else if (share(i, (c) => NUM.test(c)) >= 0.6) numCols.push(i);
    else if (share(i, (c) => /\p{L}/u.test(c)) >= 0.5) textCols.push(i);
  }
  if (!textCols.length) return { rows: [], heads: [], warnings: ['Keine Spalte mit Ortsnamen erkannt.'] };
  // Ortsspalte: die mit den meisten verschiedenen Werten
  const nameCol = textCols.sort((a, b) => new Set(col(b)).size - new Set(col(a)).size)[0];
  // km-Spalten: steigend = ab Start, fallend = bis Ziel; Überschrift „restant/to go/Rest“ entscheidet mit
  const trend = (i: number) => { const v = col(i).filter((c) => NUM.test(c)).map(num); return v.length > 1 ? v[v.length - 1] - v[0] : 0; };
  const headIs = (i: number, re: RegExp) => !!header?.[i] && re.test(header[i]);
  let fromStart: number | undefined = numCols.find((i) => headIs(i, /parcour(u|us)\b|zurück|ab start|from start|percors/i) || (trend(i) > 0 && !headIs(i, /restant|à parcourir|to go|rest|ziel|arrivo/i)));
  let toGo = numCols.find((i) => i !== fromStart && (headIs(i, /restant|à parcourir|a parcourir|to go|rest|ziel|arrivo/i) || trend(i) < 0));
  // nur eine Zahl je Zeile ohne erkennbare Richtung: gilt als km ab Start
  if (fromStart == null && toGo == null && numCols.length) { if (headIs(numCols[0], /restant|to go|rest|ziel/i)) toGo = numCols[0]; else fromStart = numCols[0]; }
  const total = lengthKm ?? (fromStart != null ? Math.max(...col(fromStart).filter((c) => NUM.test(c)).map(num)) : toGo != null ? Math.max(...col(toGo).filter((c) => NUM.test(c)).map(num)) : 0);
  if (fromStart == null && toGo == null) warnings.push('Keine km-Spalte erkannt – Punkte ohne Position.');
  const rows: MarschRow[] = [];
  for (const r of data) {
    const name = (r[nameCol] ?? '').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    let km: number | undefined;
    if (fromStart != null && NUM.test(r[fromStart] ?? '')) km = num(r[fromStart]);
    else if (toGo != null && NUM.test(r[toGo] ?? '')) km = Math.max(0, Math.round((total - num(r[toGo])) * 10) / 10);
    if (km == null) continue;
    rows.push({ km, name, times: timeCols.map((i) => normTime(r[i] ?? '') ?? ''), kind: marschKind(name) });
  }
  const heads = timeCols.map((i, n) => (header?.[i] ? header[i].replace(/\s+/g, ' ') : `Zeit ${n + 1}`));
  if (!timeCols.length) warnings.push('Keine Zeitspalten erkannt.');
  return { rows, heads, warnings };
}

const key = (s: string) => normalize(placeName(s)).replace(/\b(cote|col|de|du|la|le|des|d)\b/g, '').replace(/\s+/g, ' ').trim();

/**
 * Marschtabelle übernehmen: Zeiten an vorhandene Punkte gleichen Namens (± 2 km) hängen,
 * sonst neue Punkte anlegen. Eine frühere Marschtabelle wird ersetzt; Punkte mit eigenen
 * Notizen oder ★ bleiben erhalten.
 */
export async function applyMarschtabelle(stage: Stage, t: MarschTable): Promise<{ matched: number; added: number }> {
  const existing = alive(await db.geo.where('[raceId+stageNumber]').equals([stage.raceId, stage.number]).toArray());
  let matched = 0, added = 0;
  await mutate(['geo'], async (w) => {
    const used = new Set<string>();
    // alte Marschtabelle zurücksetzen
    for (const p of existing) {
      if (p.source === 'marschtabelle' && !p.notes && !p.starred) { await w.remove('geo', p.id); used.add(p.id); }
      else if (p.times?.length) await w.put('geo', { ...p, times: undefined });
    }
    const pool = existing.filter((p) => !used.has(p.id));
    for (const r of t.rows) {
      const k = key(r.name);
      const hit = pool.find((p) => !p.hidden && Math.abs(p.km - r.km) <= 2 && k && (key(p.name) === k || key(p.name).includes(k) || k.includes(key(p.name))));
      if (hit) {
        matched++;
        const cur = (await db.geo.get(hit.id)) ?? hit;
        await w.put('geo', { ...cur, times: r.times, kind: cur.kind === 'ort' && r.kind !== 'ort' ? r.kind : cur.kind });
      } else {
        added++;
        await w.put('geo', newRecord<New<GeoPoint>>({ raceId: stage.raceId, stageNumber: stage.number, kind: r.kind, name: r.name, km: r.km, times: r.times, source: 'marschtabelle' }) as GeoPoint);
      }
    }
  });
  await updateStage(stage.id, { scheduleHeads: t.heads });
  return { matched, added };
}
