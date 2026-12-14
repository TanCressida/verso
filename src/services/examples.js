// Profils d'exemples : ce que l'IA sait de ton quotidien pour écrire la phrase d'exemple d'un mot.
import { app } from '../app.js';
import { DEFAULT_SETTINGS } from '../data/defaults.js';

export function exampleProfiles() {
  const l = app.settings.exampleProfiles;
  return Array.isArray(l) && l.length ? l : DEFAULT_SETTINGS.exampleProfiles;
}
export function activeProfile() {
  const all = exampleProfiles();
  return all.find((p) => p.id === app.settings.exampleProfileId) || all[0];
}
/** Profil envoyé au service, ou null quand l'exemple doit rester neutre. */
export function styleFor(profile) {
  if (!profile) return null;
  const about = String(profile.about || '').trim().slice(0, 300);
  const interests = profile.interests ? app.interests.map((i) => String(i.label).slice(0, 40)).slice(0, 10) : [];
  if (!profile.tutoie && !about && !interests.length) return null;
  return { tutoie: !!profile.tutoie, about, interests };
}
export function describeProfile(p) {
  const bits = [];
  if (p.tutoie) bits.push('tutoiement');
  if (p.interests) bits.push('tes centres d\'intérêt');
  if (p.about && p.about.trim()) bits.push('ton texte');
  return bits.length ? bits.join(', ') : 'exemples neutres';
}
