import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, setDevice } from '../db/db';
import { backupFileName, buildArchive, createRestorePoint, restoreFull, restorePoint, verifyArchive, type VerifiedArchive } from '../backup/archive';
import { saveFile } from './host';
import { confirmDialog } from './dialogs';
import { fmtDate } from './state';
import { CommitInput } from './inputs';
import { chooseFolder, deviceInfo, findNewer, folderPermission, folderSupported, forgetFolder, importFromFolder, saveToFolder, type Offer } from '../backup/folderSync';

const LABEL: Record<string, string> = { riders: 'Fahrer', races: 'Rennen', stages: 'Etappen', entries: 'Startlisten-Einträge', topics: 'Themen', routes: 'Strecken', geo: 'Punkte an der Strecke', rundown: 'Zeilen Sendeablauf' };
const when = (iso?: string) => (iso ? fmtDate(iso, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '–');

/** Ordner-Sicherung für zwei Arbeitsplätze (z. B. zu Hause und im Studio über OneDrive). */
function FolderPanel({ onMsg }: { onMsg: (m: { kind: 'ok' | 'err'; text: string }) => void }) {
  const st = useLiveQuery(async () => {
    const rows = await db.device.bulkGet(['syncDir', 'deviceName', 'lastFolderSave', 'lastImportChange']);
    return { dir: rows[0]?.value as { name: string } | undefined, name: rows[1]?.value as string | undefined, save: rows[2]?.value as string | undefined, imported: rows[3]?.value as string | undefined };
  }, []);
  const [perm, setPerm] = useState<string>('none');
  const [offer, setOffer] = useState<Offer | null | undefined>(undefined);
  useEffect(() => { void deviceInfo(); void folderPermission(false).then(setPerm).catch(() => setPerm('denied')); }, [st?.dir]);
  const err = (e: unknown) => onMsg({ kind: 'err', text: e instanceof Error ? e.message : String(e) });

  if (!folderSupported()) {
    return (
      <div className="panel">
        <h2>Sicherungsordner (zwei Arbeitsplätze)</h2>
        <p className="small muted" style={{ margin: 0 }}>Dieser Browser kann nicht in einen Ordner schreiben. Bitte Chrome oder Edge verwenden – oder die Sicherung unten herunterladen und auf dem anderen Gerät wiederherstellen.</p>
      </div>
    );
  }
  return (
    <div className="panel">
      <h2>Sicherungsordner (zwei Arbeitsplätze)</h2>
      <p className="small muted" style={{ marginTop: 0 }}>Wähle einen Ordner, den beide Geräte sehen (z. B. in OneDrive). Dieses Gerät legt dort alle paar Minuten automatisch seinen Stand ab – in einer eigenen Datei. Liegt im Ordner ein neuerer Stand eines anderen Geräts, bietet das Center ihn zur Übernahme an. Vorher wird immer ein Wiederherstellungspunkt angelegt.</p>
      <div className="fields">
        <label className="field">Name dieses Geräts
          <CommitInput value={st?.name} placeholder="z. B. Zuhause oder Studio" onCommit={(v) => { if (v.trim()) void setDevice('deviceName', v.trim()); }} />
        </label>
        <div className="field">Ordner
          <div className="row" style={{ gap: 6 }}>
            <b>{st?.dir ? st.dir.name : <span className="muted">keiner gewählt</span>}</b>
            {st?.dir && perm === 'granted' && <span className="okc small">freigegeben</span>}
            {st?.dir && perm === 'prompt' && <button className="btn small" onClick={async () => setPerm(await folderPermission(true))}>Freigeben</button>}
            {st?.dir && perm === 'denied' && <span className="warn small">Zugriff verweigert – Ordner neu wählen</span>}
          </div>
        </div>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn primary" onClick={async () => { try { const d = await chooseFolder(); if (d) { setPerm('granted'); const r = await saveToFolder(d); onMsg({ kind: 'ok', text: `Ordner verbunden. Gespeichert als „${r.file}“.` }); } } catch (e) { if ((e as { name?: string }).name !== 'AbortError') err(e); } }}>{st?.dir ? 'Anderen Ordner wählen' : 'Ordner wählen …'}</button>
        {st?.dir && perm === 'granted' && <>
          <button className="btn" onClick={async () => { try { const r = await saveToFolder(); onMsg({ kind: 'ok', text: `Gespeichert als „${r.file}“.` }); } catch (e) { err(e); } }}>Jetzt sichern</button>
          <button className="btn" onClick={async () => { try { setOffer((await findNewer()) ?? null); } catch (e) { err(e); } }}>Nach neuerem Stand suchen</button>
        </>}
        {st?.dir && <button className="btn small" onClick={async () => { if (await confirmDialog('Ordner trennen? Die Dateien im Ordner bleiben erhalten.', 'Trennen')) { await forgetFolder(); setPerm('none'); } }}>Trennen</button>}
      </div>
      <p className="small" style={{ marginBottom: 0 }}>Zuletzt in den Ordner gesichert: {when(st?.save)}{st?.imported ? ` · zuletzt übernommen: Stand vom ${when(st.imported)}` : ''}</p>
      {offer === null && <p className="small okc" style={{ marginBottom: 0 }}>Kein neuerer Stand eines anderen Geräts.</p>}
      {offer && (
        <div className="banner warn">
          Neuerer Stand von <b>{offer.deviceName}</b> vom {when(offer.lastChange)}.{offer.localAlsoChanged && <> Auch hier wurde seither geändert – diese Änderungen werden ersetzt (bleiben im Wiederherstellungspunkt).</>}
          <div className="row" style={{ marginTop: 6 }}>
            <button className="btn small primary" onClick={async () => { try { await importFromFolder(offer.file); setOffer(undefined); onMsg({ kind: 'ok', text: `Stand von ${offer.deviceName} übernommen.` }); } catch (e) { err(e); } }}>Übernehmen</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function BackupView() {
  const points = useLiveQuery(() => db.restorePoints.orderBy('createdAt').reverse().toArray(), []) ?? [];
  const lastDownload = useLiveQuery(() => db.device.get('lastBackupDownload').then((r) => r?.value as string | undefined), []);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [pending, setPending] = useState<VerifiedArchive | null>(null);
  const [persist, setPersist] = useState<boolean | null>(null);
  const [usage, setUsage] = useState<string>('');
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersist);
    void navigator.storage?.estimate?.().then((e) => setUsage(e.usage != null ? `${(e.usage / 1024 / 1024).toFixed(1)} MB belegt` : ''));
  }, []);

  const download = async () => {
    const { bytes } = await buildArchive();
    const r = await saveFile(bytes, backupFileName(), 'application/zip');
    if (r.ok) { await setDevice('lastBackupDownload', new Date().toISOString()); setMsg({ kind: 'ok', text: 'Sicherung heruntergeladen. Bewahre sie ausserhalb dieses Browsers auf (z. B. OneDrive, USB-Stick).' }); }
    else setMsg({ kind: 'err', text: r.reason });
  };
  const pick = async (f: File | undefined) => {
    setMsg(null); setPending(null);
    if (!f) return;
    try { setPending(await verifyArchive(new Uint8Array(await f.arrayBuffer()))); }
    catch (e) { setMsg({ kind: 'err', text: e instanceof Error ? e.message : String(e) }); }
  };
  const restore = async () => {
    if (!pending) return;
    if (!(await confirmDialog('Den aktuellen Bestand durch die Sicherung ersetzen? Vorher wird automatisch ein Wiederherstellungspunkt angelegt.', 'Wiederherstellen'))) return;
    await restoreFull(pending);
    setPending(null);
    setMsg({ kind: 'ok', text: 'Sicherung wiederhergestellt.' });
  };

  return (
    <main style={{ maxWidth: 900 }}>
      <FolderPanel onMsg={setMsg} />
      <div className="panel">
        <h2>Sicherung herunterladen</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Alle Daten liegen nur in diesem Browser. Lade regelmässig eine Sicherung herunter – sie enthält alle Fahrer, Rennen, Startlisten und Themen (ZIP mit Prüfsummen und einer offen lesbaren Fahrerliste).</p>
        <div className="row">
          <button className="btn primary" onClick={download}>Sicherung herunterladen</button>
          <span className="small muted">{lastDownload ? `Zuletzt: ${fmtDate(lastDownload, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}` : 'Noch nie heruntergeladen'}</span>
        </div>
        <p className="small" style={{ marginBottom: 0 }}>
          Speicher: {persist === true ? <span className="okc">dauerhaft gewährt</span> : persist === false ? <><span className="warn">nicht dauerhaft</span> <button className="linkbtn" onClick={async () => setPersist((await navigator.storage?.persist?.()) ?? false)}>dauerhaft anfordern</button></> : 'unbekannt'}{usage ? ` · ${usage}` : ''}
        </p>
      </div>

      <div className="panel">
        <h2>Sicherung wiederherstellen</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Die Datei wird zuerst vollständig geprüft. Erst nach deiner Bestätigung wird der Bestand ersetzt.</p>
        <input type="file" accept=".zip" onChange={(e) => pick(e.target.files?.[0])} aria-label="Sicherungsdatei wählen" />
        {pending && (
          <div className="banner ok">
            Geprüft: Sicherung vom {fmtDate(pending.manifest.createdAt, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })} mit {Object.entries(pending.manifest.counts).map(([k, n]) => `${n} ${LABEL[k] ?? k}`).join(', ')}.
            {pending.warnings.map((w, i) => <div key={i} className="warn small">{w}</div>)}
            <div className="row" style={{ marginTop: 8 }}><button className="btn primary small" onClick={restore}>Wiederherstellen</button><button className="btn small" onClick={() => setPending(null)}>Abbrechen</button></div>
          </div>
        )}
      </div>

      {msg && <div className={`banner ${msg.kind}`} role="status">{msg.text}</div>}

      <div className="panel">
        <div className="row"><h2 className="grow">Wiederherstellungspunkte</h2><button className="btn small" onClick={async () => { await createRestorePoint('Von Hand'); setMsg({ kind: 'ok', text: 'Wiederherstellungspunkt angelegt.' }); }}>Jetzt anlegen</button></div>
        <p className="small muted" style={{ marginTop: 0 }}>Automatisch vor jeder Startliste, PCS-Übernahme, Löschung und Wiederherstellung. Die letzten 20 bleiben erhalten.</p>
        <table className="tbl">
          <tbody>
            {points.map((p) => (
              <tr key={p.id}>
                <td>{fmtDate(p.createdAt, { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                <td>{p.reason}</td>
                <td className="small muted">{(p.sizeBytes / 1024).toFixed(0)} KB</td>
                <td><button className="btn small" onClick={async () => { if (await confirmDialog(`Stand „${p.reason}“ zurückspielen? Der aktuelle Stand wird vorher gesichert.`, 'Zurückspielen')) { await restorePoint(p.id); setMsg({ kind: 'ok', text: 'Stand zurückgespielt.' }); } }}>Zurückspielen</button></td>
              </tr>
            ))}
            {!points.length && <tr><td className="muted small">Noch keine.</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
