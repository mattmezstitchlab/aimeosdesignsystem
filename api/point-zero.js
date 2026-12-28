import supabase from './db-client.js';
import { handlePoint, storage } from '../server/point-zero.mjs';

// Une seule porte pour le dépôt, l'instruction, la génération et la remise.
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Vary', 'Authorization');
  // Aucun rattachement vérifié sur ce site. Jamais de configuration reçue de la requête.
  const result = await handlePoint(storage(supabase, null), req);
  return res.status(result.status).json(result.body);
}
