import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { findNewer, folderPermission, importFromFolder, saveToFolder, type Offer } from '../backup/folderSync';
import { confirmDialog } from './dialogs';

const SAVE_EVERY = 2 * 60_000;
const CHECK_EVERY = 5 * 60_000;
const fmt = (iso: string) => new Date(iso).toLocaleString('de-CH', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

/**
 * Läuft im Hintergrund: schreibt geänderte Stände in den gewählten Ordner und meldet,
 * wenn ein anderes Gerät dort einen neueren Stand abgelegt hat. Zeigt im Kopf den Stand der Sicherung.
 */
export function SyncAgent({ live }: { live: boolean }) {
  const dev = useLiveQuery(async () => {
    const rows = await db.device.bulkGet(['syncDir', 'lastChange', 'lastFolderSave', 'lastFolderSaveChange', 'lastBackupDownload']);
    const [dir, change, save, saveChange, download] = rows.map((r) => r?.value);
    return { dir: dir as { name: string } | undefined, change: change as string | undefined, save: save as string | undefined, saveChange: saveChange as string | undefined, download: download as string | undefined };
  }, []);
  const [perm, setPerm] = useState<PermissionState | 'none'>('none');
  const [offer, setOffer] = useState<Offer | null>(null);
  const [err, setErr] = useState('');
  const busy = useRef(false);

  const refreshPerm = useCallback(async () => setPerm(await folderPermission(false).catch(() => 'denied' as const)), []);
  useEffect(() => { void refreshPerm(); }, [refreshPerm, dev?.dir]);

  const saveIfChanged = useCallback(async () => {
    if (busy.current || perm !== 'granted' || !dev?.dir || !dev.change || dev.change === dev.saveChange) return;
    busy.current = true;
    try { await saveToFolder(); setErr(''); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); } finally { busy.current = false; }
  }, [perm, dev]);

  const check = useCallback(async () => {
    if (perm !== 'granted' || !dev?.dir) return;
    try { setOffer((await findNewer()) ?? null); } catch { /* Ordner gerade nicht erreichbar */ }
  }, [perm, dev?.dir]);

  useEffect(() => {
    const t = setInterval(() => void saveIfChanged(), SAVE_EVERY);
    const onHide = () => { if (document.visibilityState === 'hidden') void saveIfChanged(); };
    document.addEventListener('visibilitychange', onHide);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onHide); };
  }, [saveIfChanged]);
  useEffect(() => {
    void check();
    const t = setInterval(() => void check(), CHECK_EVERY);
    const onFocus = () => void check();
    window.addEventListener('focus', onFocus);
    return () => { clearInterval(t); window.removeEventListener('focus', onFocus); };
  }, [check]);

  const take = async () => {
    if (!offer) return;
    const warn = offer.localAlsoChanged ? '\n\nAchtung: Auch auf diesem Gerät wurde seither etwas geändert. Diese Änderungen werden ersetzt (sie bleiben in einem Wiederherstellungspunkt erhalten).' : '';
    if (!(await confirmDialog(`Stand von „${offer.deviceName}“ (${fmt(offer.lastChange)}) übernehmen?${warn}`, 'Übernehmen'))) return;
    try { await importFromFolder(offer.file); setOffer(null); } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };

  const last = [dev?.download, dev?.save].filter(Boolean).sort().pop() as string | undefined;
  const days = last ? (Date.now() - new Date(last).getTime()) / 86_400_000 : Infinity;
  const pending = !!dev?.change && dev.change !== dev?.saveChange;

  return (
    <>
      {dev?.dir && perm === 'prompt' && (
        <button className="badge warn" onClick={async () => { setPerm(await folderPermission(true)); }} title={`Ordner „${dev.dir.name}“ wieder freigeben (der Browser fragt nach jedem Neustart)`}>Sicherungsordner freigeben</button>
      )}
      {dev?.dir && perm === 'granted' && (
        <a className={`badge ${err ? 'err' : 'ok'}`} href="#sicherung" title={err || `Ordner „${dev.dir.name}“${dev.save ? ` · zuletzt ${fmt(dev.save)}` : ''}${pending ? ' · Änderungen werden in Kürze gesichert' : ''}`}>
          {err ? 'Ordner-Sicherung fehlgeschlagen' : `Ordner ✓${dev.save ? ' ' + new Date(dev.save).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' }) : ''}${pending ? ' …' : ''}`}
        </a>
      )}
      {!(dev?.dir && perm === 'granted') && days > 3 && (
        <a className="badge warn" href="#sicherung" title="Alle Daten liegen nur in diesem Browser">{last ? `Letzte Sicherung vor ${Math.floor(days)} Tagen` : 'Noch keine Sicherung'}</a>
      )}
      {offer && !live && (
        <div className="banner warn sync-offer" role="alert">
          Neuerer Stand von <b>{offer.deviceName}</b> im Sicherungsordner ({fmt(offer.lastChange)}).
          <button className="btn small primary" onClick={take}>Übernehmen</button>
          <button className="btn small" onClick={() => setOffer(null)}>Später</button>
        </div>
      )}
      {offer && live && <a className="badge warn" href="#sicherung" title={`Neuerer Stand von ${offer.deviceName} – ausserhalb von LIVE übernehmen`}>Neuerer Stand verfügbar</a>}
    </>
  );
}
