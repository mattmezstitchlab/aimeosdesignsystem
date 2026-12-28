import supabase from './db-client.js';

// Le portail ne connaît jamais le mariage sélectionné. Les deux albums sont publics.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({error:'Lecture uniquement'});
    const {data,error}=await supabase.from('aime_albums').select('album,position,asset,description').order('album').order('position');
    if(error)throw error;
    return res.status(200).json(data);
  } catch {
    return res.status(500).json({error:'Illustrations indisponibles.'});
  }
}
