// Phrase du moment sur l'accueil. Une seule, jamais de reproche, jamais de compteur d'absence.
import { formatMinutes, dayName, weekdayIndex } from './time.js';
import { fmtUnit } from './rhythm.js';

/**
 * r : sortie de rhythmAt. ctx : { today (jour entier), lastDay (dernier jour avec séance ou null), hour, minute, name }
 */
export function momentPhrase(r, ctx) {
  const { today, lastDay, hour = 12, minute = 0, name = '' } = ctx;
  const n = name ? ` ${name}` : '';
  const u = r.unit || 'min';
  const left = fmtUnit(r.remaining, u);
  if (lastDay === null || lastDay === undefined) return 'Ton rythme commence ici. Cinq minutes comptent déjà.';
  const since = today - lastDay;
  if (r.dayMinutes === 0) {
    if (since >= 10) return `Bon retour${name ? ', ' + name : ''}. Ta semaine démarre, tout reste possible.`;
    if (since >= 3) return r.remaining > 0 ? `Ta semaine est ouverte : ${left} restent possibles.` : 'Ta semaine est déjà accomplie. Lire reste un plaisir, rien n\'est à rattraper.';
    if (since === 2) return u === 'pages' ? 'Hier est passé. Aujourd\'hui, quelques pages suffisent pour reprendre.' : 'Hier est passé. Aujourd\'hui, 10 minutes suffisent pour reprendre.';
  }
  if (r.accomplished && r.dayMinutes > 0) {
    const wd = weekdayIndex(today);
    return wd <= 3 && wd < 6
      ? `Objectif atteint dès ${dayName(today)}. Tu peux lire pour le plaisir, rien n'est à rattraper.`
      : `Semaine accomplie : ${u === 'pages' ? fmtUnit(r.weekValue, u) : formatMinutes(r.weekMinutes)} de lecture. Les ${u === 'pages' ? 'pages' : 'minutes'} en plus restent dans ton cumul.`;
  }
  if (u === 'pages' && r.dayMinutes > 0 && r.dayValue === 0) return `Noté. ${r.dayMinutes} min aujourd'hui. Indique les pages lues pour qu'elles comptent dans ton objectif.`;
  if (r.dayValue >= r.goalDay && r.dayValue > 0) return `Journée tenue : ${fmtUnit(r.dayValue, u)}. Demain repart d'une page blanche.`;
  if (r.dayValue > 0) return `Noté. ${fmtUnit(r.dayValue, u)} aujourd'hui, ${r.weekValue} sur ${r.goalEff} cette semaine.`;
  if (r.light) return `Semaine allégée : ${fmtUnit(r.goalEff, u)} suffisent. Elle compte autant.`;
  if (r.suggestLight) return `Cette semaine est chargée. L'alléger à ${fmtUnit(Math.round(r.goalWeek / 2 / 5) * 5, u)} la rendrait atteignable.`;
  if (r.accomplished) return 'Ta semaine est accomplie. Lire reste un plaisir, rien n\'est à rattraper.';
  if (hour >= 22) return `Il est ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}. Cinq minutes comptent aussi.`;
  if (hour < 12 && r.perDay > 0 && r.weekValue > 0) return `${fmtUnit(r.perDay, u).replace('min', 'minutes')} par jour suffisent à tenir la semaine.`;
  return `Bonjour${n}. Cette semaine : ${r.weekValue} ${u === 'pages' ? 'pages' : 'min'} sur ${r.goalEff}.`;
}

export function greeting(hour) { return hour < 5 ? 'Bonne nuit' : hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'; }
