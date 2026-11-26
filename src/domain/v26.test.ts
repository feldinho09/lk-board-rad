// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { useDatabase, db, setDevice, getDevice } from '../db/db';
import { applyStartlist, createRace, createRider, raceEntries, raceStages, profileFromEntry } from './center';
import { applyMarschtabelle, marschKind, parseMarschtabelle } from './marsch';
import { addPoint, stagePoints } from './geoStore';
import { birthdays, iocFromIso, nationsInField } from './field';
import { resetMentioned, textKey, toggleMentioned } from './situation';
import { matchPcsLinks, pcsRiderLinks } from '../import/pcsPaste';
import { fileNameFor, findNewer, importFromFolder, saveToFolder, type DirHandle, type FileHandleLike } from '../backup/folderSync';
import { buildExportDoc, collectExportData, DEFAULT_EXPORT } from '../export/exportDoc';

let n = 0;
beforeEach(async () => { useDatabase(`v26-${++n}-${Date.now()}`); await db.open(); });

/** Ordner im Speicher (wie OneDrive-Ordner über die File System Access API) */
function memDir(): DirHandle & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  const fh = (name: string): FileHandleLike => ({
    kind: 'file', name,
    async getFile() { return new Blob([files.get(name) as BlobPart]); },
    async createWritable() { const parts: Uint8Array[] = []; return { async write(d: BlobPart) { parts.push(d as Uint8Array); }, async close() { files.set(name, parts[0]); } }; },
  });
  return {
    kind: 'directory', name: 'OneDrive/Rad', files,
    async getFileHandle(name, o) { if (!files.has(name) && !o?.create) throw new Error('fehlt'); return fh(name); },
    async *values() { for (const name of files.keys()) yield { kind: 'file', name }; },
  };
}

describe('Sicherungsordner für zwei Geräte', () => {
  it('jedes Gerät schreibt eigene Datei; neuerer Stand des anderen Geräts wird angeboten und übernommen', async () => {
    const dir = memDir();
    // Gerät A (Zuhause)
    useDatabase(`A-${Date.now()}`); await db.open();
    await setDevice('deviceId', 'A'); await setDevice('deviceName', 'Zuhause');
    await createRider({ firstName: 'Marc', lastName: 'Hirschi' });
    await saveToFolder(dir);
    expect([...dir.files.keys()]).toEqual([fileNameFor('Zuhause')]);
    // Gerät B (Studio) – leer, bekommt Angebot
    useDatabase(`B-${Date.now()}`); await db.open();
    await setDevice('deviceId', 'B'); await setDevice('deviceName', 'Studio');
    const offer = await findNewer(dir);
    expect(offer).toMatchObject({ deviceName: 'Zuhause', file: fileNameFor('Zuhause'), localAlsoChanged: false });
    await importFromFolder(offer!.file, dir);
    expect((await db.riders.toArray()).map((r) => r.name)).toEqual(['Marc Hirschi']);
    expect(await findNewer(dir)).toBeUndefined(); // schon übernommen
    // B ändert und sichert; A sieht den neueren Stand von B
    await createRider({ firstName: 'Jan', lastName: 'Christen' });
    await saveToFolder(dir);
    expect(dir.files.size).toBe(2);
    useDatabase(`A2-${Date.now()}`); await db.open();
    await setDevice('deviceId', 'A'); await setDevice('deviceName', 'Zuhause');
    await createRider({ firstName: 'Nur', lastName: 'Lokal' });
    const o2 = await findNewer(dir);
    expect(o2?.deviceName).toBe('Studio');
    expect(o2?.localAlsoChanged).toBe(true); // A hat auch Änderungen → Warnung
    expect(await getDevice('lastFolderSave', undefined)).toBeUndefined();
  });
});

describe('Marschtabelle', () => {
  const TAB = [
    'Km parcourus\tKm à parcourir\tLocalité\t46 km/h\t44 km/h\t42 km/h',
    '0\t150\tLausanne (départ réel)\t13:10\t13:10\t13:10',
    '42,5\t107,5\tCôte de Chexbres (3e cat.)\t14:05\t14:08\t14:11',
    '80\t70\tAigle\t14:54\t14:59\t15:04',
    '95\t55\tSprint intermédiaire Monthey\t15:14\t15:20\t15:26',
    '150\t0\tArrivée Champéry\t16:26\t16:34\t16:43',
  ].join('\n');

  it('erkennt km, Orte, Zeitspalten und Art', () => {
    const t = parseMarschtabelle(TAB, 150);
    expect(t.heads).toEqual(['46 km/h', '44 km/h', '42 km/h']);
    expect(t.rows.map((r) => [r.km, r.kind])).toEqual([[0, 'ort'], [42.5, 'anstieg'], [80, 'ort'], [95, 'sprint'], [150, 'ort']]);
    expect(t.rows[2].times).toEqual(['14:54', '14:59', '15:04']);
    // nur km bis Ziel, Zeiten mit „h“
    const t2 = parseMarschtabelle('Aigle\t70\t14h54\nMonthey\t55\t15h14', 150);
    expect(t2.rows.map((r) => [r.km, r.name, r.times[0]])).toEqual([[80, 'Aigle', '14:54'], [95, 'Monthey', '15:14']]);
    expect(marschKind('Ravitaillement Bex')).toBe('verpflegung');
  });

  it('hängt Zeiten an bestehende Punkte, legt fehlende an, ersetzt eine frühere Tabelle', async () => {
    const race = await createRace({ name: 'TdS', year: 2027, kind: 'eintages', startDate: '2027-06-13' });
    const stage = (await raceStages(race.id))[0];
    await addPoint(race.id, stage.number, { name: 'Aigle', km: 79.6, kind: 'ort', source: 'wikipedia', notes: '<p>Weinbau</p>' });
    const r = await applyMarschtabelle(stage, parseMarschtabelle(TAB, 150));
    expect(r).toEqual({ matched: 1, added: 4 });
    let pts = await stagePoints(race.id, stage.number);
    expect(pts.find((p) => p.name === 'Aigle')!.times).toEqual(['14:54', '14:59', '15:04']);
    expect((await db.stages.get(stage.id))!.scheduleHeads).toEqual(['46 km/h', '44 km/h', '42 km/h']);
    // erneut mit weniger Zeilen: alte Marschtabellen-Punkte verschwinden, Aigle bleibt mit neuer Zeit
    await applyMarschtabelle((await db.stages.get(stage.id))!, parseMarschtabelle('km\tOrt\t45 km/h\n80\tAigle\t14:57', 150));
    pts = await stagePoints(race.id, stage.number);
    expect(pts.map((p) => [p.name, p.times])).toEqual([['Aigle', ['14:57']]]);
    const doc = buildExportDoc(await collectExportData(race.id), { ...DEFAULT_EXPORT, sheetGeo: true });
    expect(JSON.stringify(doc.content)).toContain('45 km/h 14:57');
  });
});

describe('Feld lesen', () => {
  it('Nationen aus den PCS-Flaggen, Profil wird ergänzt, Filterliste', async () => {
    const html = '<ul><li><span class="flag ch"></span> 11 <a href="rider/marc-hirschi">HIRSCHI Marc</a></li><li><span class="flag dk"></span> 21 <a href="rider/jonas-vingegaard-rasmussen">VINGEGAARD Jonas</a></li><li><span class="flag ch"></span> 31 <a href="rider/stefan-kung">KÜNG Stefan</a></li></ul>';
    const links = pcsRiderLinks(html);
    expect(links.map((l) => l.flag)).toEqual(['ch', 'dk', 'ch']);
    expect(iocFromIso('ch')).toBe('SUI');
    const rows = [{ bib: '11', name: 'HIRSCHI Marc' }, { bib: '21', name: 'VINGEGAARD Jonas' }, { bib: '31', name: 'KÜNG Stefan' }];
    const m = matchPcsLinks(rows, links);
    const hirschi = await createRider({ firstName: 'Marc', lastName: 'Hirschi' });
    const race = await createRace({ name: 'Tour', year: 2027, kind: 'eintages', startDate: '2027-06-13' });
    await applyStartlist(race.id, rows.map((r, i) => ({ ...r, team: 'T', pcsSlug: m[i]?.slug, nation: iocFromIso(m[i]?.flag) })));
    const es = await raceEntries(race.id);
    expect(es.map((e) => e.nation)).toEqual(['SUI', 'DEN', 'SUI']);
    expect((await db.riders.get(hirschi.id))!.nation).toBe('SUI');
    expect((await profileFromEntry(es[1].id)).nation).toBe('DEN');
    const riders = new Map((await db.riders.toArray()).map((r) => [r.id, r]));
    expect(nationsInField(es, riders)).toEqual([{ nation: 'SUI', count: 2 }, { nation: 'DEN', count: 1 }]);
  });

  it('Geburtstage heute und morgen', async () => {
    const a = await createRider({ firstName: 'Marc', lastName: 'Hirschi', birthDate: '1998-08-24' });
    const b = await createRider({ firstName: 'Jan', lastName: 'Christen', birthDate: '2004-06-26' });
    const race = await createRace({ name: 'Tour', year: 2027, kind: 'eintages', startDate: '2027-08-24' });
    await applyStartlist(race.id, [{ bib: '1', name: 'Marc Hirschi' }, { bib: '2', name: 'Jan Christen' }]);
    const es = await raceEntries(race.id);
    const riders = new Map([[a.id, a], [b.id, b]]);
    expect(birthdays(es, riders, '2027-08-24').map((x) => [x.rider.name, x.age, x.when])).toEqual([['Marc Hirschi', 29, 'heute']]);
    expect(birthdays(es, riders, '2027-06-25').map((x) => [x.rider.name, x.age, x.when])).toEqual([['Jan Christen', 23, 'morgen']]);
  });
});

describe('Schon erwähnt', () => {
  it('markieren, aufheben, zurücksetzen – pro Etappe; Schlüssel unabhängig von Leerzeichen', async () => {
    const race = await createRace({ name: 'Tour', year: 2027, kind: 'rundfahrt', startDate: '2027-06-13', stageCount: 2 });
    const [s1, s2] = await raceStages(race.id);
    await Promise.all([toggleMentioned(s1.id, 'topic:a'), toggleMentioned(s1.id, 'geo:b'), toggleMentioned(s1.id, 'topic:a')]);
    expect((await db.stages.get(s1.id))!.mentioned).toEqual(['geo:b']);
    expect((await db.stages.get(s2.id))!.mentioned).toBeUndefined();
    await resetMentioned(s1.id);
    expect((await db.stages.get(s1.id))!.mentioned).toEqual([]);
    expect(textKey('Erster  Start ')).toBe(textKey('erster start'));
  });
});
