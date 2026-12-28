import supabase from './db-client.js';

// Catalogue public uniquement. Pas de projet, de compte ou de recherche dans cette requête.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Lecture uniquement.' });
  const id = req.query?.id;
  if (id !== 'sax' && id !== 'association') return res.status(400).json({ error: 'Publication inconnue.' });
  try {
    const { data, error } = await supabase.from('aime_monde').select('publication').eq('id', id).single();
    if (error) throw error;
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).json(data.publication);
  } catch {
    return res.status(503).json({ error: 'Publication indisponible.' });
  }
}
