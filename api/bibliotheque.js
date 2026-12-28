import supabase from './db-client.js';

// Le portail de livraison ne lit que la notice publique des sources.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase
        .from('aime_bibliotheque')
        .select('id,position,etat,notice,nom')
        .order('position', { ascending: true });
      if (error) throw error;
      res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=600, stale-while-revalidate=3600');
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Lecture seule' });
  } catch {
    return res.status(500).json({ error: 'Bibliothèque indisponible' });
  }
}
