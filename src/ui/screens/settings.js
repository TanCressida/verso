import { h, clear, icon, autogrow } from '../dom.js';
import { go, sheet, toast, confirmSheet } from '../shell.js';
import { empty, field, segmented, switchRow, aiBadge } from '../components.js';
import { app, updateSettings, setWeeklyGoal, cancelGoalChange, rhythmSessions, toggleLightWeek, setInterests, today, markBackedUp, reload, undoDelete } from '../../app.js';
import { weekStart, formatDay, dayToISO } from '../../domain/time.js';
import { goalWeek, isLight, goalUnit, suggestPagesGoal, DEFAULT_WEEKLY_GOAL } from '../../domain/rhythm.js';
import { GENRES, SUPPORTS, DEFAULT_API_BASE } from '../../data/defaults.js';
import { reminderIcs } from '../../lib/ics.js';
import { buildBackup, buildZip, parseBackup, dryRun, importMerge, importReplace, takeSnapshot, unzip, exportName } from '../../data/backup.js';
import { applyAppearance } from '../appearance.js';
import { AI_FUNCTIONS } from '../../services/ai.js';
import { foldKey } from '../../lib/text.js';
import { exampleProfiles, describeProfile } from '../../services/examples.js';

export const APP_VERSION = '0.1.0';
const SECTIONS = [['rythme', 'Rythme', 'Objectif, semaine allégée, rappel'], ['apparence', 'Apparence', 'Thème, taille du texte, animations'], ['livres', 'Livres', 'Support, citations, centres d\'intérêt'], ['ia', 'Intelligence artificielle', 'Fonctions, jeton, journal des envois'], ['donnees', 'Données', 'Sauvegarde, import, corbeille'], ['apropos', 'À propos', 'Version et diagnostic']];

export function settingsScreen(section) {
  const root = h('div', { class: 'screen' });
  const s = SECTIONS.find((x) => x[0] === section);
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn', href: s ? '#/reglages' : '#/', 'aria-label': s ? 'Retour aux réglages' : 'Retour à l\'accueil' }, icon('back')), h('span', { style: { width: '44px' } })));
  root.append(h('h1', { class: 'h-large' }, s ? s[1] : 'Réglages'));
  if (!s) {
    root.append(h('div', { class: 'list' }, SECTIONS.map(([k, t, d]) => h('a', { class: 'item', href: `#/reglages/${k}` }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, t), h('div', { class: 'sub ink2' }, d)), icon('chev', 'chev')))));
    return root;
  }
  ({ rythme, apparence, livres, ia, donnees, apropos })[section](root);
  return root;
}

/* ---------- Rythme ---------- */
function rythme(root) {
  const t = today(), w = weekStart(t);
  const hist = app.settings.goalHistory || [];
  const light = isLight(app.settings.lightWeeks, w);
  const unitNow = goalUnit(hist, w);
  const pending = hist.filter((g) => g.fromWeek > w).sort((a, b) => a.fromWeek - b.fromWeek)[0] || null;
  const unit = pending ? (pending.unit === 'pages' ? 'pages' : 'min') : unitNow;
  const weekly = pending ? pending.weekly : goalWeek(hist, w);
  const noun = unit === 'pages' ? 'pages' : 'min';
  const nextMonday = w + 7;
  const opts = pending ? { fromWeek: pending.fromWeek, unit } : {};
  const upd = async (d) => { await setWeeklyGoal(Math.max(10, Math.min(unit === 'pages' ? 1500 : 1680, weekly + d)), opts); };
  const lastMinutesGoal = () => [...hist].filter((g) => g.unit !== 'pages').sort((a, b) => b.fromWeek - a.fromWeek)[0]?.weekly ?? DEFAULT_WEEKLY_GOAL;
  const changeUnit = async (v) => {
    if (v === unit) return;
    if (v === unitNow) { if (pending) await cancelGoalChange(pending.fromWeek); return; }
    const sug = v === 'pages' ? suggestPagesGoal(rhythmSessions(), t) : { weekly: lastMinutesGoal() };
    await setWeeklyGoal(sug.weekly, { fromWeek: nextMonday, unit: v });
  };
  const goalTxt = h('span', { class: 'num-2' }, `${weekly} ${noun}`);
  const perDay = h('span', { class: 'ink2' }, `soit ${Math.round(weekly / 7)} ${noun} par jour`);
  root.append(h('section', { class: 'card stack', 'aria-label': 'Objectif hebdomadaire' }, h('h2', { class: 'headline' }, pending ? `Objectif dès le ${formatDay(pending.fromWeek)}` : 'Objectif de la semaine'),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Mesurer en'), segmented([['min', 'Minutes'], ['pages', 'Pages']], unit, changeUnit, 'Unité de l\'objectif')),
    h('div', { class: 'row-flex between' }, h('button', { class: 'icon-btn', 'aria-label': `Baisser de 10 ${unit === 'pages' ? 'pages' : 'minutes'}`, onclick: () => upd(-10) }, h('span', { class: 'num-3', 'aria-hidden': 'true' }, '−10')), h('div', { style: { textAlign: 'center' }, 'aria-live': 'polite' }, goalTxt, h('div', null, perDay)), h('button', { class: 'icon-btn', 'aria-label': `Monter de 10 ${unit === 'pages' ? 'pages' : 'minutes'}`, onclick: () => upd(10) }, h('span', { class: 'num-3', 'aria-hidden': 'true' }, '+10'))),
    pending ? h('div', { class: 'stack' }, h('p', { class: 'ink2' }, `Cette semaine reste à ${goalWeek(hist, w)} ${unitNow === 'pages' ? 'pages' : 'min'}. Une semaine se mesure dans une seule unité.`), h('button', { class: 'btn ghost small', onclick: () => cancelGoalChange(pending.fromWeek) }, 'Annuler le changement'))
      : h('p', { class: 'hint' }, 'Un changement vaut pour cette semaine et les suivantes. Les semaines passées gardent leur objectif. Changer d\'unité prend effet lundi.'),
    unit === 'pages' ? h('p', { class: 'hint' }, 'Chaque séance doit noter ses pages lues pour compter : saisies, ou déduites de la page atteinte. Une séance audio ne compte pas en pages. Tes minutes restent enregistrées.') : null));
  root.append(h('div', { class: 'list' }, switchRow('Alléger cette semaine', light, async () => { await toggleLightWeek(); }, `Elle compte autant. Objectif réduit de moitié du ${formatDay(w)} au ${formatDay(w + 6)}`)));
  const rm = app.settings.reminder;
  const time = h('input', { class: 'input mono', type: 'time', value: rm.time, 'aria-label': 'Heure du rappel', onchange: (e) => updateSettings({ reminder: { ...app.settings.reminder, time: e.target.value } }) });
  const phrase = h('input', { class: 'input', value: rm.phrase, maxlength: 60, 'aria-label': 'Phrase du rappel', onchange: (e) => updateSettings({ reminder: { ...app.settings.reminder, phrase: e.target.value } }) });
  root.append(h('section', { class: 'card stack', 'aria-label': 'Rappel' }, h('h2', { class: 'headline' }, 'Un seul rappel'),
    h('p', { class: 'ink2' }, 'Une phrase qui relie la lecture à un moment précis de ta journée. Verso crée un événement quotidien que tu ajoutes au Calendrier de l\'iPhone, et que tu peux décaler.'),
    field('Quand', time), field('Ta phrase (« Après X, là, je lis N minutes »)', phrase),
    h('button', { class: 'btn small', onclick: async () => { const ics = reminderIcs({ time: time.value || rm.time, phrase: phrase.value || rm.phrase }); await shareFile(new File([ics], 'rappel-lecture-verso.ics', { type: 'text/calendar' })); } }, 'Créer l\'événement du Calendrier')));
  root.append(h('div', { class: 'list' }, h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'headline' }, 'Félicitations'), h('div', { style: { marginTop: '8px' } }, segmented([['normal', 'Normales'], ['discret', 'Discrètes'], ['none', 'Aucune']], app.settings.congrats, (v) => updateSettings({ congrats: v }), 'Niveau de félicitations')))));
}

/* ---------- Apparence ---------- */
function apparence(root) {
  const s = app.settings;
  const scale = h('input', { type: 'range', min: 85, max: 200, step: 5, value: s.textScale, 'aria-label': 'Taille du texte en pourcentage', style: { width: '100%' }, oninput: (e) => { out.textContent = `${e.target.value}%`; }, onchange: async (e) => { await updateSettings({ textScale: Number(e.target.value) }); applyAppearance(); } });
  const out = h('span', { class: 'num-3' }, `${s.textScale}%`);
  root.append(h('div', { class: 'list' },
    h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'headline' }, 'Thème'), h('div', { style: { marginTop: '8px' } }, segmented([['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']], s.theme, async (v) => { await updateSettings({ theme: v }); applyAppearance(); }, 'Thème'))),
    switchRow('Teinte du livre', s.bookTint, async (v) => { await updateSettings({ bookTint: v }); }, 'L\'écran prend la couleur de la couverture. Désactivé : fond neutre.'),
    h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'row-flex between' }, h('div', { class: 'headline' }, 'Taille du texte'), out), h('p', { class: 'hint' }, 'S\'ajoute au réglage de l\'iPhone (Réglages, Affichage et luminosité, Taille du texte).'), scale),
    h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'headline' }, 'Animations'), h('div', { style: { marginTop: '8px' } }, segmented([['auto', 'Suivre l\'iPhone'], ['reduced', 'Réduites'], ['full', 'Complètes']], s.motion, async (v) => { await updateSettings({ motion: v }); applyAppearance(); }, 'Animations'))),
    switchRow('Texte plus épais', s.bold === 'on', async (v) => { await updateSettings({ bold: v ? 'on' : 'auto' }); applyAppearance(); }, 'Complète « Texte en gras » de l\'iPhone.')));
}

/* ---------- Livres ---------- */
function livres(root) {
  const s = app.settings;
  const sel = new Set(app.interests.map((i) => i.label));
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'Centres d\'intérêt' });
  const paint = () => { clear(chips); for (const g of [...new Set([...GENRES, ...sel])]) chips.append(h('button', { class: 'chip', 'aria-pressed': String(sel.has(g)), onclick: async () => { sel.has(g) ? sel.delete(g) : sel.size < 15 && sel.add(g); paint(); await setInterests([...sel]); } }, g)); };
  paint();
  const extra = h('input', { class: 'input', placeholder: 'Ajouter un thème (ex. Rome antique)', 'aria-label': 'Ajouter un centre d\'intérêt', enterkeyhint: 'done', onkeydown: async (e) => { if (e.key === 'Enter' && e.target.value.trim() && sel.size < 15) { sel.add(e.target.value.trim()); e.target.value = ''; paint(); await setInterests([...sel]); } } });
  root.append(h('div', { class: 'list' },
    h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'headline' }, 'Support par défaut'), h('div', { style: { marginTop: '8px' } }, segmented(SUPPORTS, s.defaultSupport, (v) => updateSettings({ defaultSupport: v }), 'Support par défaut'))),
    h('div', { class: 'item', style: { display: 'block' } }, h('div', { class: 'headline' }, 'Style de citation'), h('div', { style: { marginTop: '8px' } }, segmented([['apa', 'APA'], ['chicago', 'Chicago'], ['bibtex', 'BibTeX']], s.citationStyle, (v) => updateSettings({ citationStyle: v }), 'Style de citation'))),
    switchRow('Mode simple', s.simpleMode, (v) => updateSettings({ simpleMode: v }), 'Masque les tests de mots, les idées de lecture, l\'emplacement des livres et les extras. Tes données restent stockées.')));
  root.append(h('section', { class: 'stack', 'aria-label': 'Centres d\'intérêt' }, h('h2', { class: 'h2' }, 'Centres d\'intérêt'), h('p', { class: 'ink2' }, 'Ils nourrissent les idées de lecture. Modifiables à tout moment, 15 au plus.'), chips, extra));
  const thr = h('span', { class: 'num-3' }, `${s.recoThreshold}%`);
  root.append(h('section', { class: 'card stack' }, h('div', { class: 'row-flex between' }, h('h2', { class: 'headline' }, 'Proposer une suite à'), thr), h('input', { type: 'range', min: 70, max: 95, step: 5, value: s.recoThreshold, 'aria-label': 'Seuil de proposition en pourcentage du livre', style: { width: '100%' }, oninput: (e) => (thr.textContent = `${e.target.value}%`), onchange: (e) => updateSettings({ recoThreshold: Number(e.target.value) }) }), h('p', { class: 'hint' }, 'Quand un livre atteint ce seuil, l\'accueil te propose de choisir la suite. Rien n\'est envoyé sans ton accord.')));
}

/* ---------- IA ---------- */
function ia(root) {
  const s = app.settings;
  root.append(h('p', { class: 'ink2' }, 'L\'IA est facultative et désactivée par défaut. Chaque envoi passe par ton propre service Verso, avec un aperçu de ce qui part et une trace dans le journal. Les contenus rédigés par l\'IA sont étiquetés.'));
  root.append(h('div', { class: 'list' }, Object.entries(AI_FUNCTIONS).map(([fn, f]) => switchRow(f.label, s.ai[f.flag], (v) => updateSettings({ ai: { ...app.settings.ai, [f.flag]: v } }), { 'define-word': 'Envoie le mot saisi et le profil d\'exemples choisi ci-dessous.', 'test-word': 'Envoie le mot, sa définition et ta phrase.', 'resume-reading': 'Envoie tes notes, jamais le livre.', recommend: 'Envoie tes centres d\'intérêt et les titres que tu as bien notés.' }[fn]))));
  root.append(exampleSection());
  const token = h('input', { class: 'input mono', type: 'password', autocomplete: 'off', autocapitalize: 'off', value: s.apiToken, placeholder: 'Jeton Verso', 'aria-label': 'Jeton Verso', onchange: (e) => updateSettings({ apiToken: e.target.value.trim() }) });
  const gen = h('button', { class: 'btn sec small', onclick: async () => {
    const a = new Uint8Array(24); crypto.getRandomValues(a);
    const t = [...a].map((x) => x.toString(16).padStart(2, '0')).join('');
    await updateSettings({ apiToken: t }); token.value = t; token.type = 'text';
    try { await navigator.clipboard.writeText(t); genMsg.textContent = 'Jeton créé et copié. Colle-le tel quel dans le secret VERSO_TOKEN du service.'; } catch { genMsg.textContent = 'Jeton créé. Touche le champ, sélectionne tout, copie, puis colle-le dans le secret VERSO_TOKEN du service.'; }
  } }, 'Générer un jeton');
  const genMsg = h('p', { class: 'hint', role: 'status' });
  const base = h('input', { class: 'input mono', value: s.apiBase || DEFAULT_API_BASE, placeholder: 'https://xxxx.supabase.co/functions/v1/verso', autocapitalize: 'off', 'aria-label': 'Adresse du service', onchange: (e) => updateSettings({ apiBase: e.target.value.trim() }) });
  const cap = h('input', { class: 'input mono', inputmode: 'numeric', value: s.aiDailyCap, 'aria-label': 'Plafond d\'appels par jour', onchange: (e) => updateSettings({ aiDailyCap: Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0)) }) });
  root.append(h('section', { class: 'stack' }, field('Jeton Verso', token, 'Il reste sur cet iPhone et n\'est jamais exporté.'), gen, genMsg, field('Adresse du service', base), field('Plafond d\'appels par jour', cap),
    h('div', { class: 'field' }, h('span', { class: 'label' }, 'Aperçu avant envoi'), segmented([['always', 'Toujours'], ['sensitive', 'Si sensible'], ['never', 'Jamais']], s.aiConfirm, (v) => updateSettings({ aiConfirm: v }), 'Aperçu avant envoi'))));
  root.append(h('a', { class: 'btn sec block', href: '#/reglages/ia/journal' }, 'Journal des envois'));
}

/** Profils d'exemples : neutre, quotidien, ou les tiens. Un seul est actif à la fois. */
function exampleSection() {
  const box = h('section', { class: 'stack', 'aria-label': 'Exemples de mots' });
  const paint = () => {
    clear(box);
    const list = exampleProfiles(), cur = app.settings.exampleProfileId;
    box.append(h('h2', { class: 'h2' }, 'Exemples de mots'), h('p', { class: 'ink2' }, 'Pour mieux retenir un mot, l\'IA écrit l\'exemple dans une situation qui te ressemble. Choisis le profil qu\'elle utilise. Rien n\'est envoyé tant que tu ne demandes pas une définition.'));
    box.append(h('div', { class: 'list', role: 'radiogroup', 'aria-label': 'Profil d\'exemples' }, list.map((p) => h('div', { class: 'item' },
      h('button', { class: 'grow plain', role: 'radio', 'aria-checked': String(p.id === (list.find((x) => x.id === cur) || list[0]).id), style: { textAlign: 'left', display: 'flex', alignItems: 'center', gap: '12px', minHeight: '44px' }, onclick: async () => { await updateSettings({ exampleProfileId: p.id }); paint(); } },
        h('span', { class: 'radio-dot', 'aria-hidden': 'true' }), h('span', { class: 'grow' }, h('span', { class: 'headline', style: { display: 'block' } }, p.name), h('span', { class: 'sub ink2', style: { display: 'block' } }, describeProfile(p)))),
      p.id === 'neutral' ? null : h('button', { class: 'btn ghost small', onclick: () => editProfile(p) }, 'Modifier')))));
    box.append(h('button', { class: 'btn sec small', onclick: () => editProfile(null) }, 'Nouveau profil'));
  };
  const save = async (list, extra = {}) => { await updateSettings({ exampleProfiles: list, ...extra }); paint(); };
  function editProfile(p) {
    const st = { name: p ? p.name : '', about: p ? p.about : '', tutoie: p ? p.tutoie : true, interests: p ? p.interests : false };
    sheet({ title: p ? 'Modifier le profil' : 'Nouveau profil', full: true, content: (body) => {
      const name = h('input', { class: 'input', value: st.name, placeholder: 'Ex. Au bureau, En famille', maxlength: 30, oninput: (e) => (st.name = e.target.value) });
      const about = autogrow(h('textarea', { class: 'input serif', rows: 3, maxlength: 300, placeholder: 'Ex. Je prends le RER B chaque matin, je travaille en conseil, je cuisine le dimanche.', oninput: (e) => (st.about = e.target.value) }, st.about));
      body.append(field('Nom', name), field('Ton quotidien en quelques mots', about, '300 caractères au plus. Pas de nom, ni d\'adresse, ni d\'employeur : ce texte part avec la demande.'),
        switchRow('Me tutoyer dans les exemples', st.tutoie, (v) => (st.tutoie = v), 'Quand une phrase s\'adresse à toi.'),
        switchRow('Utiliser mes centres d\'intérêt', st.interests, (v) => (st.interests = v), 'Ceux de Réglages, Livres.'));
    }, footer: (f, api) => f.append(h('div', { class: 'stack' },
      h('button', { class: 'btn block', onclick: async () => {
        const name = st.name.trim() || 'Mon profil';
        const next = { id: p ? p.id : `p-${crypto.randomUUID().slice(0, 8)}`, name: name.slice(0, 30), about: st.about.trim().slice(0, 300), tutoie: !!st.tutoie, interests: !!st.interests };
        const cur = exampleProfiles();
        await save(p ? cur.map((x) => (x.id === p.id ? next : x)) : [...cur, next], p ? {} : { exampleProfileId: next.id });
        api.close(); toast('Profil enregistré.');
      } }, 'Enregistrer'),
      p && !['neutral', 'daily'].includes(p.id) ? h('button', { class: 'btn danger block', onclick: () => { api.close(); confirmSheet({ title: 'Supprimer ce profil ?', message: 'Les mots déjà enregistrés ne changent pas.', confirm: 'Supprimer', danger: true, onConfirm: async () => { const left = exampleProfiles().filter((x) => x.id !== p.id); await save(left, app.settings.exampleProfileId === p.id ? { exampleProfileId: 'daily' } : {}); } }); } }, 'Supprimer') : null)) });
  }
  paint();
  return box;
}

export function aiJournalScreen() {
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/reglages/ia', 'aria-label': 'Retour' }, icon('back')), h('span')), h('h1', { class: 'h-large' }, 'Journal des envois'));
  const body = h('div', { class: 'stack' });
  root.append(body);
  app.repo.list('aiLog').then((logs) => {
    logs.sort((a, b) => (a.at < b.at ? 1 : -1));
    if (!logs.length) { body.append(empty('Rien n\'a été envoyé.')); return; }
    body.append(h('div', { class: 'list' }, logs.slice(0, 100).map((l) => h('details', { class: 'item', style: { display: 'block' } }, h('summary', { style: { minHeight: '44px', display: 'flex', alignItems: 'center', gap: '8px' } }, h('span', { class: 'grow' }, `${AI_FUNCTIONS[l.fn] ? AI_FUNCTIONS[l.fn].label : l.fn}`), h('span', { class: 'note ink2' }, `${l.at.slice(0, 16).replace('T', ' ')} · ${l.status === 'ok' ? 'ok' : l.status === 'pending' ? 'sans réponse' : 'échec'}`)), h('pre', { class: 'mono', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '.78rem' } }, l.payloadSent)))),
      h('button', { class: 'btn danger block', onclick: () => confirmSheet({ title: 'Effacer le journal ?', message: 'Les envois ne seront plus listés. Cela ne supprime rien chez le fournisseur du modèle.', confirm: 'Effacer', danger: true, onConfirm: async () => { for (const l of logs) await app.repo.remove('aiLog', l.id); go('/reglages/ia'); } }) }, 'Effacer le journal'));
  });
  return root;
}

/* ---------- Données ---------- */
export async function shareFile(file, { title } = {}) {
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: title || file.name }); return true; }
  } catch (e) { if (e.name === 'AbortError') return false; }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}

function donnees(root) {
  const meta = app.meta;
  const days = meta.lastBackupAt ? Math.floor((Date.now() - Date.parse(meta.lastBackupAt)) / 86400000) : null;
  root.append(h('section', { class: 'card stack' }, h('h2', { class: 'headline' }, 'Sauvegarde'),
    h('p', { class: 'ink2' }, meta.lastBackupAt ? `Dernière sauvegarde il y a ${days} jour${days > 1 ? 's' : ''}, ${meta.changesSinceBackup || 0} modification${(meta.changesSinceBackup || 0) > 1 ? 's' : ''} depuis.` : 'Aucune sauvegarde pour l\'instant. Tes données vivent sur cet iPhone : exporte-les de temps en temps.'),
    h('div', { class: 'stack' }, h('button', { class: 'btn', onclick: () => exportFlow('zip') }, icon('share'), 'Exporter tout (ZIP)'), h('button', { class: 'btn sec', onclick: () => exportFlow('json') }, 'Exporter le fichier de sauvegarde (JSON)')),
    h('p', { class: 'hint' }, 'Le ZIP contient la sauvegarde, une note Markdown par livre, des tableaux CSV et tes références BibTeX. Seul verso.json se réimporte.')));
  const fileIn = h('input', { type: 'file', accept: '.json,.zip,application/json,application/zip', hidden: true, onchange: (e) => e.target.files[0] && importFlow(e.target.files[0]) });
  root.append(h('section', { class: 'stack' }, fileIn, h('button', { class: 'btn sec block', onclick: () => fileIn.click() }, 'Importer une sauvegarde'), h('a', { class: 'btn sec block', href: '#/reglages/donnees/corbeille' }, 'Corbeille (30 jours)')));
  const persisted = h('p', { class: 'ink2', role: 'status' }, 'Vérification du stockage');
  root.append(h('section', { class: 'card stack' }, h('h2', { class: 'headline' }, 'Stockage'), persisted));
  (async () => {
    try {
      const p = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : false;
      const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      persisted.textContent = p ? 'Stockage persistant accordé : iOS ne purgera pas tes données en cas de manque de place.' : 'Stockage non garanti. Ouvre Verso depuis l\'écran d\'accueil et exporte régulièrement.';
      if (est && est.usage) persisted.textContent += ` Utilisé : ${(est.usage / 1e6).toFixed(1)} Mo.`;
      if (!p && navigator.storage && navigator.storage.persist) persisted.after(h('button', { class: 'btn sec small', onclick: async () => { const ok = await navigator.storage.persist(); toast(ok ? 'Stockage persistant accordé.' : 'iOS n\'a pas accordé la persistance.'); } }, 'Demander la persistance'));
    } catch { persisted.textContent = 'Le stockage ne peut pas être vérifié ici.'; }
  })();
  root.append(h('div', { class: 'list' }, switchRow('Rappel de sauvegarde mensuel', app.settings.backupDay > 0, (v) => updateSettings({ backupDay: v ? 1 : 0 }), 'Un bandeau à l\'ouverture si le mois est écoulé.'), switchRow('Suggérer un export après 30 modifications', app.settings.suggestAfter > 0, (v) => updateSettings({ suggestAfter: v ? 30 : 0 }))));
  root.append(h('button', { class: 'btn danger block', onclick: () => eraseFlow() }, 'Tout effacer'));
}

async function exportFlow(kind) {
  const sh = sheet({ title: kind === 'zip' ? 'Exporter tout' : 'Exporter la sauvegarde', content: (body) => body.append(h('p', { role: 'status', id: 'exp-s' }, 'Préparation du fichier')) , footer: () => {} });
  const status = sh.body.querySelector('#exp-s');
  try {
    const opts = { appVersion: APP_VERSION, deviceId: app.meta.deviceId };
    let file;
    if (kind === 'zip') { const { blob } = await buildZip(app.db, opts); file = new File([blob], exportName('zip'), { type: 'application/zip' }); }
    else { const { backup } = await buildBackup(app.db, opts); file = new File([JSON.stringify(backup, null, 2)], exportName('json'), { type: 'application/json' }); }
    status.textContent = `Fichier prêt : ${file.name}, ${(file.size / 1024).toFixed(0)} Ko.`;
    sh.footer.append(h('div', { class: 'stack' }, h('button', { class: 'btn block', autofocus: '', onclick: async () => { const ok = await shareFile(file); if (ok) { await markBackedUp(); sh.close(); toast('Sauvegarde envoyée. Vérifie qu\'elle est bien dans Fichiers.'); } } }, 'Enregistrer dans Fichiers'), kind === 'json' ? h('button', { class: 'btn sec block', onclick: async () => { try { await navigator.clipboard.writeText(await file.text()); toast('JSON copié.'); } catch { toast('La copie a échoué.'); } } }, 'Copier le JSON') : null));
  } catch (e) { status.textContent = 'L\'export a échoué. Tes données sont intactes. Réessaie.'; status.className = 'err'; }
}

async function importFlow(file) {
  const sh = sheet({ title: 'Importer une sauvegarde', full: true, content: (body) => body.append(h('p', { role: 'status', id: 'imp-s' }, 'Lecture du fichier')), footer: () => {} });
  const status = sh.body.querySelector('#imp-s');
  try {
    let text, blobs = new Map();
    if (/\.zip$/i.test(file.name)) {
      const files = await unzip(await file.arrayBuffer());
      const j = files.get('verso.json'); if (!j) throw new Error('verso.json absent de l\'archive');
      text = new TextDecoder().decode(j);
      for (const [name, bytes] of files) { const m = /^media\/(?:covers|quotes)\/(.+)\.jpg$/.exec(name); if (m) blobs.set(m[1], new Blob([bytes], { type: 'image/jpeg' })); }
    } else text = await file.text();
    const parsed = await parseBackup(text);
    if (!parsed.ok) { status.textContent = parsed.error; status.className = 'err'; return; }
    const rep = await dryRun(app.db, parsed.backup);
    const lines = Object.entries(rep.stores).filter(([, c]) => c.new || c.newer).map(([k, c]) => `${k} : ${c.new} nouveau${c.new > 1 ? 'x' : ''}, ${c.newer} plus récent${c.newer > 1 ? 's' : ''}`);
    status.textContent = `Sauvegarde du ${parsed.backup.exportedAt.slice(0, 10)} : ${parsed.backup.counts.books} livres, ${parsed.backup.counts.sessions} séances, ${parsed.backup.counts.quotes} citations.`;
    sh.body.append(h('div', { class: 'card stack' }, h('h3', { class: 'headline' }, 'Ce qui changerait'), lines.length ? h('ul', { style: { margin: 0, paddingLeft: '1.1rem' } }, lines.map((l) => h('li', null, l))) : h('p', { class: 'ink2' }, 'Rien : tout est déjà présent.'), rep.isbnDuplicates.length ? h('p', { class: 'note' }, `${rep.isbnDuplicates.length} livre${rep.isbnDuplicates.length > 1 ? 's' : ''} déjà présent${rep.isbnDuplicates.length > 1 ? 's' : ''} avec un autre identifiant (même ISBN).`) : null, parsed.orphans.length ? h('p', { class: 'note' }, `${parsed.orphans.length} élément${parsed.orphans.length > 1 ? 's' : ''} sans livre rattaché sera conservé tel quel.`) : null));
    sh.footer.append(h('div', { class: 'stack' },
      h('button', { class: 'btn block', onclick: async () => { sh.footer.querySelectorAll('button').forEach((b) => (b.disabled = true)); await takeSnapshot(app.db); const n = await importMerge(app.db, parsed.backup, blobs); await reload(); sh.close(); toast(`Fusion terminée : ${n} modification${n > 1 ? 's' : ''}.`); } }, 'Fusionner avec mes données'),
      h('button', { class: 'btn danger block', onclick: () => confirmSheet({ title: 'Remplacer toutes tes données ?', message: 'Tes données actuelles seront remplacées par celles du fichier. Une copie interne de sécurité est faite avant.', confirm: 'Remplacer', danger: true, onConfirm: async () => { await takeSnapshot(app.db); await importReplace(app.db, parsed.backup, blobs); await reload(); sh.close(); toast('Données remplacées.'); } }) }, 'Remplacer mes données')));
  } catch (e) { status.textContent = 'Ce fichier n\'a pas pu être lu. Tes données sont intactes.'; status.className = 'err'; }
}

function eraseFlow() {
  let typed = '';
  sheet({ title: 'Tout effacer', content: (body) => body.append(h('p', null, 'Livres, séances, citations, mots et réglages seront supprimés de cet iPhone. Exporte d\'abord si tu veux garder une copie.'), field('Tape EFFACER pour confirmer', h('input', { class: 'input mono', autocapitalize: 'characters', oninput: (e) => (typed = e.target.value) }))), footer: (f, api) => f.append(h('button', { class: 'btn danger block', onclick: async () => { if (typed.trim() !== 'EFFACER') { toast('Tape EFFACER en capitales.'); return; } api.close(); indexedDB.deleteDatabase('verso'); localStorage.clear(); setTimeout(() => location.replace(location.pathname), 300); } }, 'Effacer définitivement')) });
}

export function trashScreen() {
  const root = h('div', { class: 'screen' });
  root.append(h('div', { class: 'top' }, h('a', { class: 'icon-btn', href: '#/reglages/donnees', 'aria-label': 'Retour' }, icon('back')), h('span')), h('h1', { class: 'h-large' }, 'Corbeille'), h('p', { class: 'ink2' }, 'Les éléments supprimés sont conservés 30 jours.'));
  const body = h('div', { class: 'stack' });
  root.append(body);
  app.repo.trash().then((items) => {
    if (!items.length) { body.append(empty('La corbeille est vide.')); return; }
    body.append(h('div', { class: 'list' }, items.map(({ store, record }) => h('div', { class: 'item' }, h('div', { class: 'grow' }, h('div', { class: 'headline' }, record.title || record.term || (record.text ? record.text.slice(0, 40) + '…' : `${record.minutes} min`)), h('div', { class: 'sub ink2' }, `${{ books: 'Livre', quotes: 'Citation', words: 'Mot', sessions: 'Séance' }[store]}, supprimé le ${record.deletedAt.slice(0, 10)}`)), h('button', { class: 'btn sec small', onclick: async () => { await undoDelete(store, record.id); toast('Élément restauré.'); go('/reglages/donnees'); } }, 'Restaurer')))));
  });
  return root;
}

/* ---------- À propos ---------- */
function apropos(root) {
  root.append(h('div', { class: 'list' }, h('div', { class: 'item' }, h('div', { class: 'grow' }, 'Version'), h('span', { class: 'mono ink2' }, APP_VERSION)), h('div', { class: 'item' }, h('div', { class: 'grow' }, 'Appareil'), h('span', { class: 'mono ink2' }, (app.meta.deviceId || '').slice(0, 8))), h('div', { class: 'item' }, h('div', { class: 'grow' }, 'Installée le'), h('span', { class: 'ink2' }, (app.meta.installedAt || '').slice(0, 10)))));
  root.append(h('p', { class: 'ink2' }, 'Verso fonctionne sans compte, sur cet iPhone. Les couvertures et fiches proviennent d\'Open Library et de Google Books, les définitions du Wiktionnaire.'));
  root.append(h('button', { class: 'btn sec block', onclick: async () => { const rows = await app.repo.list('diag'); const text = rows.map((r) => `${r.at} ${r.level} ${r.code} ${r.route}`).join('\n') || 'Aucun incident.'; try { await navigator.clipboard.writeText(text); toast('Diagnostic copié.'); } catch { toast('La copie a échoué.'); } } }, 'Copier le diagnostic'));
}
