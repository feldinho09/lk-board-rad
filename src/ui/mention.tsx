import { createContext, useContext } from 'react';
import { textKey, toggleMentioned } from '../domain/situation';

/** LIVE: Was wurde an der aktuellen Etappe schon erwähnt? */
export interface MentionApi { has(key: string): boolean; toggle(key: string): void }
export const MentionContext = createContext<MentionApi | null>(null);
export const useMention = () => useContext(MentionContext);

export function mentionApi(stageId: string | undefined, list: string[] | undefined): MentionApi | null {
  if (!stageId) return null;
  const set = new Set(list ?? []);
  return { has: (k) => set.has(k), toggle: (k) => void toggleMentioned(stageId, k) };
}

export const starKey = (scope: string, html: string) => {
  const text = typeof DOMParser !== 'undefined' ? new DOMParser().parseFromString(html, 'text/html').body.textContent ?? html : html;
  return `star:${scope}:${textKey(text)}`;
};

/** Knopf „erwähnt“ – grün mit Haken, wenn schon gesagt. */
export function MentionBtn({ k, label }: { k: string; label?: string }) {
  const m = useMention();
  if (!m) return null;
  const on = m.has(k);
  return (
    <button className={`mention-btn ${on ? 'on' : ''}`} aria-pressed={on} title={on ? 'Erwähnt – Klick hebt es auf' : 'Als erwähnt markieren'} aria-label={`${label ?? ''} ${on ? 'erwähnt' : 'als erwähnt markieren'}`.trim()} onClick={(e) => { e.stopPropagation(); m.toggle(k); }}>
      {on ? '✓' : '○'}
    </button>
  );
}
