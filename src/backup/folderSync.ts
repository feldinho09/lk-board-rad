/**
 * Sicherung in einen gewählten Ordner (z. B. OneDrive) – für zwei Arbeitsplätze.
 *
 * Jedes Gerät schreibt seine eigene Datei „Rad Command Center – <Gerät>.zip“ (nie die des
 * anderen). Beim Start und regelmässig schaut das Center, ob ein anderes Gerät einen
 * neueren Stand abgelegt hat, und bietet ihn zur Übernahme an (vorher Wiederherstellungspunkt).
 * Nur Chrome/Edge (File System Access API), keine Installation nötig.
 */
import { unzipSync, strFromU8 } from 'fflate';
import { db, getDevice, setDevice, uuid, nowIso } from '../db/db';
import { buildArchive, restoreFull, verifyArchive, type Manifest } from './archive';

export const PREFIX = 'Rad Command Center – ';

/* Minimal-Typen der File System Access API (nicht in allen TS-DOM-Versionen enthalten) */
export interface DirHandle {
  kind: 'directory';
  name: string;
  getFileHandle(name: string, o?: { create?: boolean }): Promise<FileHandleLike>;
  values(): AsyncIterable<{ kind: string; name: string }>;
  queryPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission?(o: { mode: 'readwrite' }): Promise<PermissionState>;
}
export interface FileHandleLike {
  kind: 'file';
  name: string;
  getFile(): Promise<File | Blob & { lastModified?: number }>;
  createWritable(): Promise<{ write(d: BlobPart): Promise<void>; close(): Promise<void> }>;
}

export const folderSupported = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

export async function deviceInfo(): Promise<{ id: string; name: string }> {
  let id = await getDevice<string | undefined>('deviceId', undefined);
  if (!id) { id = uuid(); await setDevice('deviceId', id); }
  let name = await getDevice<string | undefined>('deviceName', undefined);
  if (!name) { name = guessDeviceName(); await setDevice('deviceName', name); }
  return { id, name };
}
function guessDeviceName() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const os = /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Gerät';
  return `${os}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}
export const fileNameFor = (deviceName: string) => `${PREFIX}${deviceName.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'Gerät'}.zip`;

export const getFolder = () => getDevice<DirHandle | undefined>('syncDir', undefined);

export async function chooseFolder(): Promise<DirHandle | undefined> {
  const pick = (window as unknown as { showDirectoryPicker?: (o: object) => Promise<DirHandle> }).showDirectoryPicker;
  if (!pick) return undefined;
  const dir = await pick({ id: 'rad-command-center', mode: 'readwrite' });
  await setDevice('syncDir', dir);
  return dir;
}
export async function forgetFolder() { await db.device.delete('syncDir'); }

/** 'granted' | 'prompt' | 'denied' | 'none' (kein Ordner) */
export async function folderPermission(ask = false): Promise<PermissionState | 'none'> {
  const dir = await getFolder();
  if (!dir) return 'none';
  if (!dir.queryPermission) return 'granted';
  let p = await dir.queryPermission({ mode: 'readwrite' });
  if (p === 'prompt' && ask && dir.requestPermission) p = await dir.requestPermission({ mode: 'readwrite' });
  return p;
}

/** Zeitpunkt der letzten Änderung am Bestand (von mutate gesetzt). */
export const lastChange = () => getDevice<string | undefined>('lastChange', undefined);

export interface SyncManifest extends Manifest { deviceId?: string; deviceName?: string; lastChange?: string; /** Stand, den dieses Gerät zuletzt übernommen hat */ lastImportChange?: string }

/** Eigenen Stand in den Ordner schreiben. */
export async function saveToFolder(dir?: DirHandle): Promise<{ file: string; at: string }> {
  dir ??= await getFolder();
  if (!dir) throw new Error('Kein Ordner gewählt.');
  const dev = await deviceInfo();
  const change = (await lastChange()) ?? nowIso();
  const imported = (await getDevice<string | undefined>('lastImportChange', undefined)) ?? '';
  const { bytes } = await buildArchive(undefined, `Automatische Sicherung ${dev.name}`, { deviceId: dev.id, deviceName: dev.name, lastChange: change, lastImportChange: imported });
  const name = fileNameFor(dev.name);
  const fh = await dir.getFileHandle(name, { create: true });
  const w = await fh.createWritable();
  await w.write(bytes as BlobPart);
  await w.close();
  const at = nowIso();
  await setDevice('lastFolderSave', at);
  await setDevice('lastFolderSaveChange', change);
  return { file: name, at };
}

/** Nur das Manifest einer Sicherung lesen (schnell, ohne Daten zu prüfen). */
async function readManifest(fh: FileHandleLike): Promise<SyncManifest | undefined> {
  try {
    const f = await fh.getFile();
    const files = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (x) => x.name === 'manifest.json' });
    return files['manifest.json'] ? (JSON.parse(strFromU8(files['manifest.json'])) as SyncManifest) : undefined;
  } catch { return undefined; }
}

export interface Offer { file: string; deviceName: string; lastChange: string; localAlsoChanged: boolean }

/** Gibt es im Ordner einen neueren Stand eines ANDEREN Geräts? */
export async function findNewer(dir?: DirHandle): Promise<Offer | undefined> {
  dir ??= await getFolder();
  if (!dir) return undefined;
  const dev = await deviceInfo();
  const mine = (await lastChange()) ?? '';
  const imported = (await getDevice<string | undefined>('lastImportChange', undefined)) ?? '';
  let best: Offer | undefined;
  for await (const e of dir.values()) {
    if (e.kind !== 'file' || !e.name.startsWith(PREFIX) || !e.name.endsWith('.zip')) continue;
    const m = await readManifest(await dir.getFileHandle(e.name));
    if (!m || m.deviceId === dev.id || !m.lastChange) continue;
    // Hat das andere Gerät seit seiner letzten Übernahme selbst etwas geändert?
    if (m.lastChange <= (m.lastImportChange ?? '')) continue;
    // Neuer als hier – oder (Konflikt) älter, aber noch nie übernommen
    if (m.lastChange === mine || (m.lastChange < mine && m.lastChange <= imported)) continue;
    if (m.lastChange <= imported) continue;
    if (!best || m.lastChange > best.lastChange) best = { file: e.name, deviceName: m.deviceName ?? e.name, lastChange: m.lastChange, localAlsoChanged: false };
  }
  // Auch hier seit der letzten Übernahme etwas geändert? Das ginge beim Übernehmen verloren.
  if (best) best.localAlsoChanged = !!mine && mine > imported;
  return best;
}

/** Stand eines anderen Geräts übernehmen (vollständig geprüft, vorher Wiederherstellungspunkt). */
export async function importFromFolder(file: string, dir?: DirHandle): Promise<void> {
  dir ??= await getFolder();
  if (!dir) throw new Error('Kein Ordner gewählt.');
  const f = await (await dir.getFileHandle(file)).getFile();
  const v = await verifyArchive(new Uint8Array(await f.arrayBuffer()));
  const m = v.manifest as SyncManifest;
  await restoreFull(v);
  const change = m.lastChange ?? m.createdAt;
  await setDevice('lastImportChange', change);
  await setDevice('lastChange', change);
}

/** Letzte Sicherung irgendeiner Art (Download oder Ordner). */
export async function lastBackupAt(): Promise<string | undefined> {
  const a = await getDevice<string | undefined>('lastBackupDownload', undefined);
  const b = await getDevice<string | undefined>('lastFolderSave', undefined);
  return [a, b].filter(Boolean).sort().pop();
}
