import supabase from './db-client.js';

// Aides de lecture publiques des scènes existantes. Aucun état d’exercice ou de projet.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method !== 'GET') return res.status(405).json({error:'Lecture seule.'});
    const {data,error}=await supabase.from('aime_exercices').select('id,geste,repere').order('id',{ascending:true});
    if(error)throw error;
    res.setHeader('Cache-Control','public, max-age=120, s-maxage=600');
    return res.status(200).json(data);
  } catch {
    return res.status(500).json({error:'Les consignes des exercices sont indisponibles.'});
  }
}
