// Les catalogues et les variantes distants nécessitent un choix explicite du responsable.
export const portal = import.meta.env.VITE_PORTAIL === 'actif';
export const archive = import.meta.env.VITE_ARCHIVE_LOCALE === 'oui';
export interface Entry {
  id: string;
  position: number;
  etat: string;
  notice: string;
  nom: string;
}
export async function getLibrary(online: boolean): Promise<Entry[]> {
  const r = await fetch(online && portal ? '/api/bibliotheque' : '/bibliotheque.json', {
    signal: AbortSignal.timeout(6000),
  });
  if (!r.ok) throw Error('Bibliothèque inaccessible');
  const data = await r.json();
  if (!Array.isArray(data) || !data.length) throw Error('Bibliothèque absente');
  return data;
}
