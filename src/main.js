import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import { h } from './ui/dom.js';
import { init, app, onChange, today } from './app.js';
import { mountShell, route, go, path, toast } from './ui/shell.js';
import { applyAppearance } from './ui/appearance.js';
import { homeScreen } from './ui/screens/home.js';
import { booksScreen, addBookScreen } from './ui/screens/books.js';
import { bookScreen } from './ui/screens/book.js';
import { quotesScreen } from './ui/screens/quotes.js';
import { wordsScreen, wordScreen } from './ui/screens/words.js';
import { bilanScreen } from './ui/screens/bilan.js';
import { settingsScreen, aiJournalScreen, trashScreen } from './ui/screens/settings.js';
import { onboardingScreen } from './ui/screens/onboarding.js';
import { setTint } from './ui/shell.js';
import { registerSw } from './sw-register.js';
import { logDiag } from './diag.js';

route('/', () => homeScreen(), { tab: '/', title: () => 'Accueil' });
route('/livres', () => { setTint(null); return booksScreen(); }, { tab: '/livres', title: () => 'Livres' });
route('/livres/ajout', () => { setTint(null); return addBookScreen(); }, { tab: '/livres', title: () => 'Ajouter un livre' });
route('/livres/:id', (id) => bookScreen(id), { tab: '/livres', title: (id) => (app.books.find((b) => b.id === id) || {}).title || 'Livre' });
route('/citations', () => { setTint(null); return quotesScreen(); }, { tab: '/citations', title: () => 'Citations' });
route('/mots', () => { setTint(null); return wordsScreen(); }, { tab: '/mots', title: () => 'Mots' });
route('/mots/:id', (id) => { setTint(null); return wordScreen(id); }, { tab: '/mots', title: () => 'Mot' });
route('/bilan', () => bilanScreen(), { tab: '/bilan', title: () => 'Bilan' });
route('/reglages', () => { setTint(null); return settingsScreen(); }, { tab: '/', title: () => 'Réglages' });
route('/reglages/ia/journal', () => aiJournalScreen(), { tab: '/', title: () => 'Journal des envois' });
route('/reglages/donnees/corbeille', () => trashScreen(), { tab: '/', title: () => 'Corbeille' });
route('/reglages/:section', (s) => { setTint(null); return settingsScreen(s); }, { tab: '/', title: () => 'Réglages' });
route('/bienvenue', () => onboardingScreen(), { title: () => 'Bienvenue' });

addEventListener('error', (e) => logDiag('error', e.message));
addEventListener('unhandledrejection', (e) => logDiag('rejection', String(e.reason && e.reason.message || e.reason)));

async function boot() {
  const root = document.getElementById('app');
  try {
    await init();
  } catch (e) {
    root.replaceChildren(h('main', { class: 'screen' }, h('h1', { class: 'h1' }, 'Verso ne peut pas ouvrir ses données'), h('p', { class: 'ink2', role: 'alert' }, e && e.name === 'DbTooNewError' ? 'Ces données viennent d\'une version plus récente de Verso. Mets l\'app à jour.' : 'Le stockage de l\'iPhone est inaccessible. Ferme l\'app puis rouvre-la. Tes données ne sont pas supprimées.')));
    return;
  }
  applyAppearance();
  onChange(applyAppearance);
  mountShell(root);
  if (!app.settings.onboarded && path() !== '/bienvenue') go('/bienvenue');
  registerSw((reg) => toast('Nouvelle version prête.', { action: 'Relancer', onAction: () => { reg.waiting && reg.waiting.postMessage('skip'); }, ms: 15000 }));
}
boot();
