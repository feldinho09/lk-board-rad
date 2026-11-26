/** LIVE-Rennsituation: Gruppen mit Abstand und Startnummern. */
import type { SituationGroup } from './types';
import { updateStage } from './center';
import { db } from '../db/db';


const gid = () => Math.random().toString(36).slice(2, 10);
export const newGroup = (label: string): SituationGroup => ({ id: gid(), label, bibs: [] });

/** „11 21, 22“ → [„11“, „21“, „22“] (doppelte entfernt) */
export const parseBibs = (v: string) => [...new Set(v.split(/[\s,;/+]+/).map((x) => x.trim()).filter((x) => /^\d{1,3}$/.test(x)))];

export async function saveSituation(stageId: string, groups: SituationGroup[]) {
  await updateStage(stageId, { situation: { groups, at: new Date().toISOString() } });
}

/** Startnummer in eine Gruppe verschieben (aus allen anderen entfernen). */
export function moveBib(groups: SituationGroup[], bib: string, toId: string): SituationGroup[] {
  return groups.map((g) => ({ ...g, bibs: g.id === toId ? [...new Set([...g.bibs, bib])] : g.bibs.filter((b) => b !== bib) }));
}

/** Gruppen auf dem aktuellen Stand der Datenbank ändern (keine veralteten Werte bei schnellen Eingaben). */
let chain: Promise<unknown> = Promise.resolve();
export function updateSituation(stageId: string, fn: (groups: SituationGroup[]) => SituationGroup[]): Promise<void> {
  const run = chain.then(async () => {
    const cur = await db.stages.get(stageId);
    await saveSituation(stageId, fn(cur?.situation?.groups ?? []));
  });
  chain = run.catch(() => undefined);
  return run;
}

// ------------------------------------------------------------------ Schon erwähnt (pro Etappe)

/** Kurzer, stabiler Schlüssel aus einem Text (für ★-Zeilen). */
export function textKey(text: string): string {
  let h = 5381;
  const t = text.replace(/\s+/g, ' ').trim().toLowerCase();
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

let mChain: Promise<unknown> = Promise.resolve();
/** Als erwähnt markieren bzw. Markierung entfernen (auf frischem Stand, nacheinander). */
export function toggleMentioned(stageId: string, key: string, on?: boolean): Promise<void> {
  const run = mChain.then(async () => {
    const st = await db.stages.get(stageId);
    const cur = new Set(st?.mentioned ?? []);
    const want = on ?? !cur.has(key);
    if (want) cur.add(key); else cur.delete(key);
    await updateStage(stageId, { mentioned: [...cur] });
  });
  mChain = run.catch(() => undefined);
  return run;
}
export const resetMentioned = (stageId: string) => updateStage(stageId, { mentioned: [] });
