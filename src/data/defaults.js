export const DEFAULT_API_BASE = 'https://juttmusayffocflnpzhs.supabase.co/functions/v1/verso';
export const DEFAULT_SETTINGS = {
  id: 'main',
  goalHistory: [{ fromWeek: 0, weekly: 210 }],
  lightWeeks: [],
  reminder: { on: false, time: '21:30', phrase: 'Après le dîner, sur le canapé, je lis 20 minutes.' },
  progressDisplay: 'pages',
  theme: 'auto', bookTint: true, textScale: 100, motion: 'auto', bold: 'auto',
  defaultSupport: 'paper', citationStyle: 'apa', langs: ['fr', 'en'], simpleMode: false,
  ai: { define: false, test: false, resume: false, recommend: false },
  aiConfirm: 'sensitive', recoThreshold: 85, aiDailyCap: 50, aiLogDays: 180,
  apiToken: '', apiBase: DEFAULT_API_BASE,
  exampleProfileId: 'daily',
  exampleProfiles: [
    { id: 'neutral', name: 'Neutre', about: '', tutoie: false, interests: false },
    { id: 'daily', name: 'Mon quotidien', about: '', tutoie: true, interests: true },
  ],
  backupDay: 1, suggestAfter: 30, congrats: 'normal', onboarded: false,
};

export const SUPPORTS = [['paper', 'Papier'], ['ebook', 'Liseuse'], ['audio', 'Audio']];
export const GENRES = ['Roman', 'Polar', 'Science-fiction', 'Fantasy', 'Histoire', 'Biographie', 'Essai', 'Sciences', 'Économie', 'Philosophie', 'Management', 'Poésie', 'BD', 'Jeunesse'];
export const MOODS = [['calm', 'Posé'], ['focused', 'Concentré'], ['tired', 'Fatigué'], ['distracted', 'Distrait'], ['joy', 'Joyeux']];
export const ABANDON = [['not_for_me', 'Pas pour moi'], ['bad_time', 'Mauvais moment'], ['too_hard', 'Trop difficile'], ['boring', 'Ennuyeux'], ['other', 'Autre']];
