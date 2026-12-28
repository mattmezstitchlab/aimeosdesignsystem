import { createContext, useContext } from 'react';
import type { Entry } from './edition';
import type { ProjectionSpec } from './presentation/flows';
import {
  DEF_CONFIG,
  DEF_PARAMS,
  SKILLS,
  FINISHES,
  LEVELS,
  COMBOS,
  ranges,
  WEDDING_INSTRUMENTS,
  CONCEPTS,
} from './reference/registry';
export { DEF_PARAMS, SKILLS, FINISHES, LEVELS, COMBOS, WEDDING_INSTRUMENTS, CONCEPTS };
export type Skill = (typeof SKILLS)[number];
export type Params = ReturnType<typeof DEF_PARAMS>;
export type Config = {
  chain: string[];
  finish: keyof typeof FINISHES;
  rosette: boolean;
  formula: string;
  level: keyof typeof LEVELS;
};
export type Prefs = { reduce: boolean; large: boolean; contrast: boolean; flat: boolean; detail?:boolean; level?:'essentiel'|'detail'|'connexions' };
export const parameters = ranges as [keyof Params, string, number, number, number][];
export function cleanParams(o: Partial<Params>) {
  const p = DEF_PARAMS();
  for (const [k, , min, max] of parameters) {
    const n = o?.[k];
    if (typeof n === 'number' && n >= min && n <= max) p[k] = n;
  }
  return p;
}
export function cleanConfig(o: Partial<Config>): Config {
  const c = DEF_CONFIG() as Config;
  if (Array.isArray(o?.chain))
    c.chain = [...new Set(o.chain.filter((id) => SKILLS.some((s) => s.id === id)))];
  if (c.chain.includes('wedding') && !c.chain.includes('organize'))
    c.chain.splice(c.chain.indexOf('wedding'), 0, 'organize');
  if (typeof o?.finish === 'string' && Object.hasOwn(FINISHES, o.finish)) c.finish = o.finish;
  if (typeof o?.level === 'string' && Object.hasOwn(LEVELS, o.level)) c.level = o.level;
  if (typeof o?.rosette === 'boolean') c.rosette = o.rosette;
  return c;
}
export function parseConfiguration(text: string) {
  const input = JSON.parse(text);
  const config = cleanConfig(input?.config),
    params = cleanParams(input?.params);
  if (
    !Array.isArray(input?.config?.chain) ||
    input.config.chain.join() !== config.chain.join() ||
    !['finish', 'level', 'rosette'].every((k) => input.config[k] === config[k as keyof Config]) ||
    !parameters.every(([k]) => input.params?.[k] === params[k])
  )
    throw Error('Configuration non reconnue.');
  return { config, params };
}
export function read<T>(name: string, fallback: T): T {
  try {
    const key='aime.living.'+name;
    const current=['projet','type','mariage','chapitre'].includes(name)?sessionStorage.getItem(key):null;
    return JSON.parse(current??localStorage.getItem(key)??'null')??fallback;
  } catch {
    return fallback;
  }
}
export const skill = (id: string) => SKILLS.find((s) => s.id === id)!;
// Traduction d’affichage des textes fournis par les règles et le registre uniquement.
// Ne pas modifier les identifiants, les notes ou les noms saisis par l’utilisateur.
export function plain(text: string) {
  return text
    .replace('Aucune expérience compatible — résolution complète via AIME CONVERGENCE.','Aucun précédent comparable. Les solutions ont été recalculées pour ce mariage.')
    .replace(/\b(?:AIME )?Genesis\b/gi,'Créer mon mariage').replace(/\b(?:AIME )?Autopilot\b/gi,'Assistance automatique')
    .replace(/\b(?:AIME )?Convergence\b/gi,'Solutions').replace(/\b(?:AIME )?Synapse\b/gi,'Mes expériences')
    .replace(/Jumeau numérique/gi,'simulation').replace(/\bWedding\b/g,'Mariage')
    .replace(/\bPlanning\b/g,'Calendrier').replace(/\bplanning(s?)\b/g,'calendrier$1').replace(/\bPlacement\b/g,'Tables').replace(/\bCommunications?\b/g,'Messages')
    .replace('Mettre à jour le statut RSVP','Modifier la réponse d’un invité').replace(/(réponse|réponse\(s\)|présences) RSVP/g,'$1')
    .replace(/\bRSVP\b/g,'des invités').replace(/\bskill(s?)\b/gi,'compétence$1').replace(/\b(?:une |la )?Chain\b/gi,'votre sélection')
    .replace('Contrôle anti-doublon événementiel','Éviter les doublons').replace('Clés d’idempotence vérifiées','Chaque action est comptée une seule fois')
    .replace('les clés d’idempotence et les limites d’exécution','les doublons et le nombre d’étapes').replace('Synchronisation cloud désactivée','Aucune copie en ligne')
    .replace(' (calcul pur)','').replace('de façon déterministe ', '').replace('pistes déterministes de réduction budgétaire','économies possibles')
    .replace(/instruments radiaux/g,'outils').replace(/\b(?:[Ii]nstrument|[Aa]gent)(s?)\b/g,'outil$1')
    .replace(/[Uu]ne formule/g,'Un automatisme').replace(/[Ll]a formule/g,'L’automatisme').replace(/[Ff]ormule(s?)/g,'automatisme$1');
}
export function selected(c: Config) {
  return c.chain.map(skill).filter(Boolean);
}
export const combos = (c: Config) => COMBOS.filter((s) => s.ids.every((id) => c.chain.includes(id)));
export const skillCopy = (s: Skill, c: Config) => plain(
  c.level === 'decouvrir'
    ? s.simple
    : c.level === 'comprendre'
      ? s.daily
      : c.level === 'explorer'
        ? s.explore
        : s.capabilities.join(' · '));
export function nextChain(c: Config, id: string) {
  if (c.chain.includes(id))
    return c.chain.filter((k) => k !== id && !(id === 'organize' && k === 'wedding'));
  return [...c.chain, ...(id === 'wedding' && !c.chain.includes('organize') ? ['organize'] : []), id];
}
export const weddingOn = (c: Config) => c.chain.includes('wedding') && c.chain.includes('organize');
export const guide = 'mode-emploi';
export const guidePages = {capsule:'Ma capsule',projets:'Mes projets',calendrier:'Mon calendrier',sauvegarde:'Sauvegarde'};
export const go = (path: string) => {
  window.location.hash = '/' + path;
};
export const num = (i: number) => String(i).padStart(2, '0');
export const euro = (n: number) =>
  new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(n);
export function download(file: string, contents: string | Blob | ArrayBuffer, type = 'application/json') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(contents instanceof Blob ? contents : new Blob([contents], { type }));
  link.download = file;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
export const kinds={personnelle:'Ma capsule',mariage:'Mariage',professionnelle:'Entreprise',association:'Association',evenement:'Événement',projet:'Projet'} as const;
export type Kind=keyof typeof kinds;
export const membersLabel=(kind:Kind)=>({personnelle:'Participations',mariage:'Prestataires',professionnelle:'Équipe',association:'Membres',evenement:'Intervenants',projet:'Équipe'})[kind];
export const modes: Record<string, string> = {
  recit: 'Découvrir',
  application: 'Ma capsule',
};
export type Settings = {
  cfg: Config;
  change: (value: Partial<Config>) => void;
  toggle: (id: string) => void;
  params: Params;
  setParams: (v: Params) => void;
  pref: Prefs;
  preferences: (v: Partial<Prefs>) => void;
  motion: boolean;
  notice: (text: string) => void;
  catalogue: Entry[];
  speak: (text: string) => void;
  reading: boolean;
  zen: boolean;
  setZen: (enabled: boolean) => void;
  openSettings: () => void;
  screen?: ProjectionSpec;
  present: (spec:ProjectionSpec) => void;
  enableGl: (enabled: boolean) => void;
  gl: boolean;
  refresh: () => void;
  path: string[];
};
export const Context = createContext<Settings | null>(null);
export function useSettings() {
  const value = useContext(Context);
  if (!value) throw Error('Configuration non initialisée');
  return value;
}
