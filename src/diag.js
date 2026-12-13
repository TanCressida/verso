// Journal de diagnostic : date, niveau, code, route. Jamais de contenu utilisateur.
import { app } from './app.js';
export async function logDiag(level, code) {
  try {
    if (!app.repo) return;
    await app.repo.save('diag', { at: new Date().toISOString(), level, code: String(code).slice(0, 120), route: location.hash.slice(0, 40) }, { event: false });
    const rows = (await app.repo.list('diag', { withDeleted: true })).sort((a, b) => (a.at < b.at ? 1 : -1));
    for (const r of rows.slice(200)) await app.repo.softDelete('diag', r.id).catch(() => {});
  } catch {}
}
