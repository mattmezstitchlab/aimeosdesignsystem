import supabase from './db-client.js';

// Annuaire de démonstration exclusivement. Aucun accès aux projets ni aux mémoires ME.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({error:'Annuaire en lecture seule.'});
    const {data,error}=await supabase.from('aime_capsules').select('id,position,name,profile').order('position',{ascending:true});
    if(error)throw error;
    res.setHeader('Cache-Control','public, max-age=60, s-maxage=180');
    return res.status(200).json(data);
  } catch {
    return res.status(500).json({error:'L’annuaire de démonstration est momentanément indisponible.'});
  }
}
