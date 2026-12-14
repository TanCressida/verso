// Faux client Supabase pour les tests de la fonction : verso_ai_bump compte en mémoire.
const counts = new Map();
export const createClient = () => ({ rpc: async (_n, { p_day, p_fn, p_cap }) => { const k = p_day + p_fn; const n = (counts.get(k) || 0) + 1; if (n > p_cap) return { data: -1, error: null }; counts.set(k, n); return { data: n, error: null }; } });
