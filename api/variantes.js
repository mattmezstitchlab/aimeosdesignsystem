import supabase from './db-client.js';
import { createHash } from 'node:crypto';

// Option de la vitrine uniquement. Pas de noms, de projets, de texte libre ou de mémoire.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const client = req.headers.authorization?.replace(/^Bearer /, '');
    if (!client || !uuid.test(client)) return res.status(401).json({ error: 'Appareil non reconnu' });
    const scope = createHash('sha256').update(client).digest('hex');
    const table = () => supabase.from('aime_variantes');
    const fields = 'id,chain,finish,rosette,created_at';
    if (req.method === 'GET') {
      const { data, error } = await table()
        .select(fields)
        .eq('scope', scope)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return res.status(200).json(data);
    }
    const { id, chain, finish, rosette } = req.body || {};
    if (req.method !== 'POST' && !uuid.test(id))
      return res.status(400).json({ error: 'Variante invalide' });
    if (req.method === 'DELETE') {
      const { error } = await table().delete().eq('scope', scope).eq('id', id);
      if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'POST' || req.method === 'PUT') {
      if (
        !Array.isArray(chain) ||
        chain.length > 6 ||
        new Set(chain).size !== chain.length ||
        !['titanium', 'pearl', 'graphite', 'champagne'].includes(finish) ||
        typeof rosette !== 'boolean'
      )
        return res.status(400).json({ error: 'Paramètres invalides' });
      const registry = await supabase.from('aime_bibliotheque').select('id');
      if (registry.error) throw registry.error;
      if (!chain.every((id) => registry.data.some((s) => s.id === id)))
        return res.status(400).json({ error: 'Compétence inconnue' });
      const row = { chain, finish, rosette };
      const cmd =
        req.method === 'POST'
          ? table().insert({ ...row, scope })
          : table().update(row).eq('scope', scope).eq('id', id);
      const { data, error } = await cmd.select(fields).maybeSingle();
      if (error) throw error;
      if (!data) return res.status(404).json({ error: 'Variante introuvable' });
      return res.status(req.method === 'POST' ? 201 : 200).json(data);
    }
    return res.status(405).json({ error: 'Méthode non disponible' });
  } catch {
    return res.status(500).json({ error: 'Enregistrement indisponible' });
  }
}
