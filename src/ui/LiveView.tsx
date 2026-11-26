import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, alive, getDevice, setDevice } from '../db/db';
import { RACE_SECTIONS, RIDER_SECTIONS, STATUS_LABEL, type Entry, type Race, type Rider, type Stage, type Topic } from '../domain/types';
import { ageOn, raceEntries, topicsFor } from '../domain/center';
import { normalize } from '../domain/text';
import { LiveText, RichView } from './rich';
import { PROFILE_LABEL, fmtDate, stageLabel, useCurrent } from './state';
import { openPcs, PcsLink } from './pcs';
import { entryPcsUrl } from '../domain/center';
import { OnAir } from './ProgramView';
import { GeoLive } from './GeoView';
import { Situation, groupOf } from './Situation';
import { nudgeKmToGo } from '../domain/geoStore';
import { splitStarred } from '../domain/richtext';
import { StarredList } from './rich';
import { MentionBtn, MentionContext, mentionApi, starKey, useMention } from './mention';
import { birthdays, entryNation, nationsInField } from '../domain/field';
import { resetMentioned } from '../domain/situation';
import { setEntryStatus } from '../domain/center';
import { kmToGo } from '../domain/geo';
import { stagePoints, stageRoute } from '../domain/geoStore';
import type { EntryStatus } from '../domain/types';

/**
 * LIVE: links das Feld, Mitte die Fahrerkarte (★-Zeilen zuoberst), rechts Etappe und Rennen.
 * Nur Lesen – bearbeitet wird in „Fahrer“, „Rennen“ und „Themen“.
 * Tastatur: Ziffer = Startnummer, Buchstabe oder / = Namenssuche, + / − = km to go, Esc = schliessen.
 */
export function LiveView() {
  const cur = useCurrent();
  const race = cur.race;
  const entries = useLiveQuery(() => (race ? raceEntries(race.id) : Promise.resolve([] as Entry[])), [race?.id]) ?? [];
  const riders = useLiveQuery(async () => new Map(alive(await db.riders.toArray()).map((r) => [r.id, r])), []) ?? new Map<string, Rider>();
  const topics = useLiveQuery(async () => alive(await db.topics.toArray()), []) ?? [];
  const [sel, setSel] = useState<string | null>(null);
  const [onlyProfiles, setOnlyProfiles] = useState(false);
  const [qs, setQs] = useState<string | null>(null);
  const compact = useLiveQuery(() => getDevice('liveCompact', true), []) ?? true;
  const zoom = useLiveQuery(() => getDevice('liveZoom', 1), []) ?? 1;
  const pcsOnBib = useLiveQuery(() => getDevice('livePcsOnBib', true), []) ?? true;
  const [pcsBlocked, setPcsBlocked] = useState(false);
  const nation = useLiveQuery(() => getDevice<string>('liveNation', ''), []) ?? '';

  useEffect(() => { void getDevice<string | null>(`liveSel:${race?.id}`, null).then(setSel); }, [race?.id]);
  const choose = (id: string) => { setSel(id); if (race) void setDevice(`liveSel:${race.id}`, id); };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (qs !== null || e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.key === '+' || e.key === '-' || e.key === '−') && race && cur.stage) { e.preventDefault(); void nudgeKmToGo(race.id, cur.stage, e.key === '+' ? 1 : -1); }
      else if (/^[0-9]$/.test(e.key) || /^\p{L}$/u.test(e.key)) { e.preventDefault(); setQs(e.key); }
      else if (e.key === '/') { e.preventDefault(); setQs(''); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [qs, race, cur.stage]);

  if (!cur.ready) return null;
  if (!race) return <main><div className="panel empty-state">Noch kein Rennen. Lege unter <a href="#rennen">Rennen</a> eines an und füge die Startliste ein.</div></main>;

  const entry = entries.find((e) => e.id === sel);
  const nations = nationsInField(entries, riders);
  const groups = groupByTeam(entries.filter((e) => (!onlyProfiles || e.riderId) && (!nation || entryNation(e, e.riderId ? riders.get(e.riderId) : undefined) === nation)));
  const mention = mentionApi(cur.stage?.id, cur.stage?.mentioned);
  const setZoom = (z: number) => void setDevice('liveZoom', Math.max(0.8, Math.min(1.6, Math.round(z * 10) / 10)));

  return (
    <MentionContext.Provider value={mention}>
    <div className="live-board" style={zoom !== 1 ? { zoom } : undefined}>
      <nav className="startlist" aria-label="Startliste">
        <div className="row" style={{ justifyContent: 'space-between', padding: '0 4px 6px' }}>
          <button className="btn small" onClick={() => setQs('')} title="Suche: Ziffer für Startnummer, Buchstabe für Namen">Suchen <kbd className="muted small">/</kbd></button>
          <label className="check small"><input type="checkbox" checked={onlyProfiles} onChange={(e) => setOnlyProfiles(e.target.checked)} /> nur Profile</label>
        </div>
        <div className="row live-tools" style={{ padding: '0 4px 6px', gap: 4 }}>
          <button className="btn small" onClick={() => setZoom(zoom - 0.1)} aria-label="Schrift kleiner" title="Schrift kleiner">A−</button>
          <span className="small muted" style={{ minWidth: '3em', textAlign: 'center' }}>{Math.round(zoom * 100)} %</span>
          <button className="btn small" onClick={() => setZoom(zoom + 0.1)} aria-label="Schrift grösser" title="Schrift grösser">A+</button>
          <span className="grow" />
          <label className="check small" title="Bei der Suche nach Startnummer die Fahrerseite auf PCS im Fenster „pcs“ öffnen"><input type="checkbox" checked={pcsOnBib} onChange={(e) => void setDevice('livePcsOnBib', e.target.checked)} /> PCS</label>
          <label className="check small" title="Nur ★-Zeilen und Aktuell offen, Rest eingeklappt"><input type="checkbox" checked={compact} onChange={(e) => void setDevice('liveCompact', e.target.checked)} /> Stichworte</label>
        </div>
        {nations.length > 1 && (
          <div className="row" style={{ padding: '0 4px 6px', gap: 4 }}>
            <select value={nation} onChange={(e) => void setDevice('liveNation', e.target.value)} aria-label="Nation" style={{ flex: 1 }}>
              <option value="">Alle Nationen</option>
              {nations.map((n) => <option key={n.nation} value={n.nation}>{n.nation} ({n.count})</option>)}
            </select>
            {nation && <button className="btn small" onClick={() => void setDevice('liveNation', '')} title="Filter aufheben">✕</button>}
          </div>
        )}
        {!entries.length && <p className="muted small" style={{ padding: 6 }}>Keine Startliste. In <a href={`#rennen-${race.id}`}>Rennen</a> einfügen.</p>}
        {groups.map(([team, list]) => (
          <div key={team}>
            <div className="team">{team || 'ohne Team'}</div>
            {list.map((e) => (
              <button key={e.id} className={`${e.id === sel ? 'on' : ''} ${e.status !== 'aktiv' ? 'out' : ''}`} onClick={() => choose(e.id)} title={e.status !== 'aktiv' ? STATUS_LABEL[e.status] : undefined}>
                <span className="bib">{e.bib ?? ''}</span>
                <span className="grow">{e.name}</span>
                {e.status !== 'aktiv' && <span className="st">{e.status.toUpperCase()}</span>}
                {(() => { const n = entryNation(e, e.riderId ? riders.get(e.riderId) : undefined); return n ? <span className="nat">{n}</span> : null; })()}
                {e.riderId && <span className="dot" title="Profil vorhanden" />}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <section aria-label="Fahrer" className="live-center">
        {cur.stage && <Situation stage={cur.stage} entries={entries} selected={entry} onPick={(e) => choose(e.id)} />}
        {entry ? <RiderCard entry={entry} rider={entry.riderId ? riders.get(entry.riderId) : undefined} race={race} stage={cur.stage} topics={topics} compact={compact} />
          : <div className="live-card empty-state">Fahrer wählen: links anklicken, Startnummer tippen oder Namen schreiben.</div>}
        <TodayInField entries={entries} riders={riders} day={cur.stage?.date ?? race.startDate ?? new Date().toISOString().slice(0, 10)} onPick={(e) => choose(e.id)} />
        {cur.stage && <StillToMention race={race} stage={cur.stage} topics={topics} />}
      </section>

      <aside className="live-side" aria-label="Etappe und Rennen">
        <StagePanel race={race} stage={cur.stage} topics={topics} />
      </aside>

      {qs !== null && <QuickSearch initial={qs} entries={entries} onClose={() => setQs(null)} onPick={(id, byBib) => {
        choose(id); setQs(null);
        const e = entries.find((x) => x.id === id);
        if (byBib && pcsOnBib && e) {
          const r = e.riderId ? riders.get(e.riderId) : undefined;
          setPcsBlocked(!openPcs(entryPcsUrl(e, r), false));
        }
      }} />}
      {pcsBlocked && <div className="banner warn" role="alert" style={{ position: 'fixed', bottom: 12, left: 12, right: 12, zIndex: 50 }}>Das PCS-Fenster wurde vom Browser blockiert. Bitte für diese Seite Pop-ups erlauben (Symbol rechts in der Adressleiste). <button className="btn small" onClick={() => setPcsBlocked(false)}>OK</button></div>}
    </div>
    </MentionContext.Provider>
  );
}

function groupByTeam(entries: Entry[]): [string, Entry[]][] {
  const m = new Map<string, Entry[]>();
  for (const e of entries) m.set(e.team ?? '', [...(m.get(e.team ?? '') ?? []), e]);
  return [...m];
}

function GroupLine({ entry, stage, rider, day }: { entry: Entry; stage?: Stage; rider?: Rider; day?: string }) {
  const g = groupOf(stage, entry.bib);
  const bd = rider && day ? birthdays([entry], new Map([[rider.id, rider]]), day)[0] : undefined;
  if (!g && !bd) return null;
  return (
    <p className="live-ranks">
      {bd && <span className="chip flag">{bd.when === 'heute' ? `Geburtstag heute: ${bd.age}` : `morgen ${bd.age}. Geburtstag`}</span>}
      {g && <span className="chip kerb">{g.label}{g.gap ? ` ${g.gap}` : ''}</span>}
    </p>
  );
}

/** Status direkt in LIVE setzen (Aufgabe, Zeitlimit …). */
function StatusLine({ entry, stage }: { entry: Entry; stage?: Stage }) {
  const set = (st: EntryStatus) => void setEntryStatus(entry.id, st, stage?.number);
  return (
    <div className="status-line">
      {entry.status !== 'aktiv'
        ? <><b className="err">{STATUS_LABEL[entry.status]}{entry.statusStage != null ? ` (Etappe ${entry.statusStage})` : ''}</b><button className="btn small" onClick={() => set('aktiv')}>Wieder im Rennen</button></>
        : <select value="" onChange={(e) => e.target.value && set(e.target.value as EntryStatus)} aria-label={`Ausfall ${entry.name}`} className="small">
            <option value="">Ausfall erfassen …</option>
            {(['dnf', 'dns', 'otl', 'dsq'] as EntryStatus[]).map((k) => <option key={k} value={k}>{STATUS_LABEL[k]}</option>)}
          </select>}
    </div>
  );
}

/** Abschnitt in LIVE; „Stichworte“: nur ★-Zeilen offen, Rest eingeklappt. */
function Sec({ title, value, compact, open, extra, scope }: { title: string; value?: string; compact: boolean; open?: boolean; extra?: React.ReactNode; scope?: string }) {
  if (!compact || open) return <div className="live-sec"><h3>{title}{extra}</h3><LiveText value={value} scope={scope} /></div>;
  const { starred, rest } = splitStarred(value);
  if (!starred.length && !rest) return null;
  return (
    <div className="live-sec">
      {starred.length > 0 && <><h3>{title}{extra}</h3><div className="live-text"><StarredList items={starred} scope={scope} /></div></>}
      {rest && (
        <details className="live-more">
          <summary>{starred.length ? `Mehr ${title}` : title}</summary>
          <div className="live-text"><RichView value={rest} /></div>
        </details>
      )}
    </div>
  );
}

function RiderCard({ entry, rider, race, stage, topics, compact }: { entry: Entry; rider?: Rider; race: Race; stage?: Stage; topics: Topic[]; compact: boolean }) {
  const day = stage?.date ?? race.startDate ?? new Date().toISOString().slice(0, 10);
  if (!rider) {
    return (
      <div className="live-card">
        <div className="live-name"><span className="bibbig">{entry.bib}</span><h1 className="grow">{entry.name}</h1><PcsLink url={entryPcsUrl(entry)} /></div>
        <p className="live-facts">{[entry.nation, entry.team].filter(Boolean).join(' · ')}</p>
        {entry.pronunciation && <p className="live-facts">Aussprache: <b>{entry.pronunciation}</b></p>}
        <GroupLine entry={entry} stage={stage} />
        <StatusLine entry={entry} stage={stage} />
        {entry.note && <Sec title="Bei diesem Rennen" value={entry.note} compact={compact} open scope={`entry:${entry.id}`} />}
        <p className="muted">Kein Profil. In <a href={`#rennen-${race.id}`}>Rennen → Startliste</a> mit „+ Profil“ anlegen.</p>
      </div>
    );
  }
  const age = ageOn(rider.birthDate, day);
  const rt = topicsFor(topics, { riderId: rider.id }).filter((t) => !t.raceId || t.raceId === race.id);
  const facts: React.ReactNode[] = [];
  if (rider.nation || entry.nation) facts.push(<b key="n">{rider.nation || entry.nation}</b>);
  if (entry.team || rider.team) facts.push(<span key="t">{entry.team || rider.team}</span>);
  if (age != null) facts.push(<span key="a"><b>{age}</b> Jahre</span>);
  if (rider.riderType) facts.push(<span key="ty">{rider.riderType}</span>);
  if (rider.heightCm || rider.weightKg) facts.push(<span key="hw">{[rider.heightCm ? `${rider.heightCm} cm` : '', rider.weightKg ? `${rider.weightKg} kg` : ''].filter(Boolean).join(' / ')}</span>);
  if (rider.birthPlace) facts.push(<span key="bp">geb. in {rider.birthPlace}</span>);
  if (rider.residence) facts.push(<span key="re">wohnt in {rider.residence}</span>);
  return (
    <div className="live-card">
      <div className="live-name">
        <span className="bibbig">{entry.bib}</span><h1>{rider.name}</h1>
        <span className="grow" />
        <a className="btn small" href={`#fahrer-${rider.id}`}>Bearbeiten</a>
        <PcsLink url={entryPcsUrl(entry, rider)} />
      </div>
      <p className="live-facts">{facts.map((f, i) => <span key={i}>{i > 0 && ' · '}{f}</span>)}</p>
      {(entry.pronunciation || rider.pronunciation) && <p className="live-facts">Aussprache: <b>{entry.pronunciation || rider.pronunciation}</b></p>}
      <GroupLine entry={entry} stage={stage} rider={rider} day={day} />
      <StatusLine entry={entry} stage={stage} />
      {entry.note && <Sec title="Bei diesem Rennen" value={entry.note} compact={compact} open scope={`entry:${entry.id}`} />}
      <div className="live-sec"><h3>Aktuell{rider.aktuellAt ? <span className="muted small" style={{ textTransform: 'none', letterSpacing: 0 }}> · Stand {fmtDate(rider.aktuellAt)}</span> : null}</h3><LiveText value={rider.sections.aktuell} emptyText="Noch nichts Aktuelles erfasst." scope={`rider:${rider.id}`} /></div>
      {rt.length > 0 && (
        <div className="live-sec"><h3>Themen</h3>
          {rt.filter((t) => !compact || t.starred).map((t) => <LiveTopic key={t.id} t={t} />)}
          {compact && rt.some((t) => !t.starred) && (
            <details className="live-more"><summary>{rt.filter((t) => !t.starred).length} weitere Themen: {rt.filter((t) => !t.starred).map((t) => t.title).join(', ')}</summary>{rt.filter((t) => !t.starred).map((t) => <LiveTopic key={t.id} t={t} />)}</details>
          )}
        </div>
      )}
      {RIDER_SECTIONS.filter((s) => s.key !== 'aktuell').map((s) => rider.sections[s.key] ? <Sec key={s.key} title={s.label} value={rider.sections[s.key]} compact={compact} scope={`rider:${rider.id}`} /> : null)}
    </div>
  );
}

function LiveTopic({ t }: { t: Topic }) {
  const m = useMention();
  return (
    <div className={`live-topic ${m?.has(`topic:${t.id}`) ? 'said' : ''}`} style={{ borderLeftColor: t.starred ? 'var(--flag)' : 'var(--line)' }}>
      <div className="small row" style={{ gap: 4 }}><span className="grow"><span className={`kind ${t.kind}`}>{t.kind}</span>{t.title ? <b> {t.title}</b> : null}{t.source ? <span className="muted"> · {t.source}</span> : null}</span><MentionBtn k={`topic:${t.id}`} label={t.title} /></div>
      <div className="live-text"><RichView value={t.body} /></div>
    </div>
  );
}

function StagePanel({ race, stage, topics }: { race: Race; stage?: Stage; topics: Topic[] }) {
  const rt = topicsFor(topics, { raceId: race.id, stageNumber: stage?.number }).filter((t) => t.riderIds.length === 0 || t.starred);
  return (
    <>
      {stage && (
        <div className="panel side-stage">
          <h2>{stageLabel(stage, race.kind)}{stage.date ? <span className="muted small"> · {fmtDate(stage.date, { weekday: 'short', day: 'numeric', month: 'numeric' })}</span> : null}</h2>
          <p className="side-facts">{[[stage.start, stage.finish].filter(Boolean).join(' – '), stage.distanceKm ? `${stage.distanceKm} km` : '', stage.profile ? PROFILE_LABEL[stage.profile] : ''].filter(Boolean).join(' · ')}</p>
          <OnAir race={race} stage={stage} />
          <GeoLive race={race} stage={stage} />
          {stage.notes && <div className="side-sub"><LiveText value={stage.notes} scope={`stage:${stage.id}`} /></div>}
        </div>
      )}
      {RACE_SECTIONS.filter((s) => race.sections[s.key]).map((s) => (
        <div className="panel" key={s.key}><h2>{s.label}</h2><LiveText value={race.sections[s.key]} scope={`race:${race.id}:${s.key}`} /></div>
      ))}
      {rt.length > 0 && <div className="panel"><h2>Themen</h2>{rt.map((t) => <LiveTopic key={t.id} t={t} />)}</div>}
    </>
  );
}

function QuickSearch({ initial, entries, onPick, onClose }: { initial: string; entries: Entry[]; onPick: (id: string, byBib: boolean) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const [i, setI] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current?.focus(); const v = ref.current?.value.length ?? 0; ref.current?.setSelectionRange(v, v); }, []);
  const hits = useMemo(() => {
    const t = q.trim();
    if (!t) return entries.slice(0, 12);
    if (/^\d+$/.test(t)) return [...entries.filter((e) => e.bib === t), ...entries.filter((e) => e.bib !== t && e.bib?.startsWith(t))].slice(0, 12);
    const n = normalize(t);
    return entries.filter((e) => normalize(`${e.name} ${e.team ?? ''}`).split(' ').some((w) => w.startsWith(n)) || normalize(e.name).includes(n)).slice(0, 12);
  }, [q, entries]);
  return (
    <div className="qsearch" onClick={onClose}>
      <div className="box" onClick={(e) => e.stopPropagation()}>
        <input ref={ref} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} aria-label="Startnummer oder Name" placeholder="Startnummer oder Name …"
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.preventDefault(); onClose(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, hits.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
            if (e.key === 'Enter' && hits[i]) onPick(hits[i].id, /^\d+$/.test(q.trim()));
          }} />
        <ul>
          {hits.map((h, k) => (
            <li key={h.id}><button className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={() => onPick(h.id, /^\d+$/.test(q.trim()))}>
              <b style={{ color: 'var(--accent)', minWidth: '2.5em', textAlign: 'right' }}>{h.bib}</b><span className="grow">{h.name}</span><span className="muted small">{h.team}</span>
            </button></li>
          ))}
          {!hits.length && <li className="muted" style={{ padding: 8 }}>Kein Fahrer gefunden.</li>}
        </ul>
      </div>
    </div>
  );
}

/** Geburtstage im Feld (heute und morgen) – nur Fahrer mit Profil und Geburtsdatum. */
function TodayInField({ entries, riders, day, onPick }: { entries: Entry[]; riders: Map<string, Rider>; day: string; onPick: (e: Entry) => void }) {
  const list = birthdays(entries, riders, day);
  if (!list.length) return null;
  return (
    <div className="panel today">
      <h2>Heute im Feld</h2>
      {list.map((b) => (
        <button key={b.entry.id} className="today-row" onClick={() => onPick(b.entry)}>
          <span className="bib">{b.entry.bib}</span> <b>{b.rider.name}</b> <span className="muted">{b.when === 'heute' ? `hat heute Geburtstag – wird ${b.age}` : `wird morgen ${b.age}`}</span>
        </button>
      ))}
    </div>
  );
}

/** Was für diese Etappe vorgesehen ist (★-Themen, ★-Punkte, ★-Zeilen der Etappe) und noch nicht erwähnt wurde. */
function StillToMention({ race, stage, topics }: { race: Race; stage: Stage; topics: Topic[] }) {
  const m = useMention();
  const route = useLiveQuery(() => stageRoute(race.id, stage.number), [race.id, stage.number]);
  const points = useLiveQuery(() => stagePoints(race.id, stage.number), [race.id, stage.number]) ?? [];
  const [showDone, setShowDone] = useState(false);
  if (!m) return null;
  const length = route?.lengthKm ?? stage.distanceKm ?? 0;
  const items: { key: string; label: React.ReactNode; sort: number }[] = [];
  for (const t of topics) if (t.starred && t.raceId === race.id && (t.stageNumber == null || t.stageNumber === stage.number)) items.push({ key: `topic:${t.id}`, label: <><span className={`kind ${t.kind}`}>{t.kind}</span> {t.title || 'Thema'}</>, sort: 1000 });
  for (const p of points) if (p.starred && !p.hidden) items.push({ key: `geo:${p.id}`, label: <><span className="geo-live-km small">{kmToGo(length, p.km).toFixed(1)}</span> {p.name}</>, sort: kmToGo(length, p.km) });
  for (const h of splitStarred(stage.notes).starred) items.push({ key: starKey(`stage:${stage.id}`, h), label: <span dangerouslySetInnerHTML={{ __html: h }} />, sort: 2000 });
  if (!items.length) return null;
  items.sort((a, b) => b.sort - a.sort);
  const open = items.filter((i) => !m.has(i.key));
  const done = items.filter((i) => m.has(i.key));
  return (
    <div className="panel still">
      <div className="row">
        <h2 className="grow" style={{ margin: 0 }}>Noch unterbringen <span className="muted small">{done.length} von {items.length} erwähnt</span></h2>
        {done.length > 0 && <button className="btn small" onClick={() => setShowDone(!showDone)}>{showDone ? 'Erwähnte ausblenden' : 'Erwähnte zeigen'}</button>}
        {done.length > 0 && <button className="btn small" onClick={() => void resetMentioned(stage.id)} title="Alle Markierungen dieser Etappe aufheben">Zurücksetzen</button>}
      </div>
      {[...open, ...(showDone ? done : [])].map((i) => (
        <div key={i.key} className={`still-row ${m.has(i.key) ? 'said' : ''}`}><span className="grow">{i.label}</span><MentionBtn k={i.key} /></div>
      ))}
      {!open.length && <p className="okc small" style={{ margin: '4px 0 0' }}>Alles Vorgesehene ist erwähnt.</p>}
    </div>
  );
}
