# Verso : système de régularité

Objectif : lire environ 30 min par jour, sans série ni culpabilité. Postulat : la régularité se joue sur 10 secondes de saisie, une phrase d'accueil et une semaine qui ne se remet jamais à zéro. Ce qui n'y contribue pas sort de l'accueil.

## 1. Diagnostic des maquettes actuelles

**Ce qui aide.** « Rien lu hier. Ta semaine reste ouverte. » (Main) est le bon ton. Le rituel du soir (Duo) pose une heure fixe. Les couvertures de Library et Year sont le germe du mur de couvertures.

**Ce qui distrait ou contredit le focus group.**
- Le cercle de 45% de l'accueil mesure le livre, pas le rythme. Aucun écran n'affiche d'objectif.
- « Noter ma page » impose la page comme unité. Le consensus : minutes obligatoires, page facultative.
- Le stepper −10 / −1 / +1 / +10 coûte 3 à 5 touchers pour +14 pages.
- « Fin estimée 29 déc. » (Book) et « Encore 176 pages pour un 10ème avant le 31 déc. » (Year) sont des prédictions et des échéances, interdites par le focus group.
- Les tuiles « Reprendre » et « Ce soir, 22:15 » doublent le bouton principal et le rappel.
- Les puces d'humeur à emoji encombrent la saisie.
- Les ambiances (lampe, pluie, cheminée) et l'avatar relèvent du décor.

**Ce qui manque.** Minutes, objectif, fenêtre « X jours sur 14 », semaine allégée, rattrapage, clôture de semaine, minuteur facultatif, revue du rythme, états de retour.

**Je supprime** : cercle de livre, fin estimée, compte à rebours de l'année, tuiles, ambiances, emoji, avatar. **Je déplace** : « Reprendre sans spoiler » dans la fiche du livre, humeur et page dans la confirmation, rituel du soir dans Réglages > Rappel.

## 2. Modèle de rythme

### Règles arbitrées

| Sujet | Décision |
|---|---|
| Unité | Minutes entières, 1 à 600 par séance. |
| Objectif | 30 min par jour, stocké en minutes par semaine (210). Réglable par pas de 5 min par jour (10 à 90). |
| Semaine | Lundi à dimanche, jour logique qui change à 04:00. |
| Semaine allégée | 50% de l'objectif, arrondi à 5 min. Activable pour la semaine en cours ou la suivante, sans limite. Après 3 de suite, Verso propose de revoir l'objectif. |
| Semaine accomplie | W ≥ objectif effectif. Les minutes en plus restent dans le cumul. |
| Jour de présence | Au moins 5 min. En dessous, les minutes comptent pour la semaine mais pas pour la fenêtre. |
| Fenêtre glissante | Présences sur les 14 derniers jours, affichée « 9 jours sur 14 ». Aucune cible, aucune alerte. |
| Ce qui compte | Papier, liseuse, audio (minutes écoutées) et « Autre lecture » sans livre suivi : 1 min = 1 min. Seuls les livres suivis alimentent page et pourcentage. |
| Séance | Une ligne par saisie. Plusieurs séances par jour s'additionnent. |
| Rattrapage | Séance ajoutée sur un jour passé, jusqu'à 13 jours en arrière depuis l'accueil (comme la fenêtre), au-delà via l'historique du livre avec confirmation. Une semaine close se recalcule : si elle devient accomplie, elle l'est, « complétée après coup ». |
| Rattrapage proactif | Le lendemain d'un jour vide, une carte demande « Tu as lu sans le noter ? » (10, 20, 30 min, « Non »). Une fois, 1 jour seulement. |
| Suppression | Douce, annulable 10 s, restaurable 30 jours. Les statuts de semaine sont dérivés, jamais stockés. |
| Édition | Minutes, jour, livre, support, page. Journalisée. |
| Garde-fous | Au-delà de 120 min : « 300 min, soit 5 h. C'est exact ? ». Doublon (mêmes minutes et livre sous 60 s) : « Déjà noté ». Page inférieure à la dernière : « Relecture ? » |
| Jour logique | Une séance appartient au jour de sa **fin**, moins 4 h. Une lecture 23:50 à 00:20 compte pour la veille. |
| Fuseau | Le jour est calculé à la création avec le fuseau du moment et figé. Un changement de fuseau ne déplace jamais une séance passée. |

### Formules (jours = entiers depuis le 1er jan. 1970, jamais d'objet Date dans les calculs)

```
logicalDay(tsMs, offMin) = floor((tsMs + offMin*60000 - 4*3600000) / 86400000)
weekStart(d)   = d - ((d + 3) mod 7)          // lundi
round5(x)      = 5 * round(x / 5)             // .5 arrondi vers le haut
D(d)           = somme(minutes des séances non supprimées avec day == d)
W(w)           = somme(D(d)) pour d de w à w+6
goalWeek(w)    = dernier objectif dont fromWeek <= w (défaut 210)
goalEff(w)     = light(w) ? round5(goalWeek(w)/2) : goalWeek(w)
goalDay(w)     = round5(goalEff(w)/7)
present(d)     = D(d) >= 5
window14(t)    = nombre de d dans [t-13, t] avec present(d)
accomplie(w)   = W(w) >= goalEff(w)
reste(t)       = max(0, goalEff(w) - W(w))
left(t)        = max(1, (w+6 - t + 1) - (D(t) >= goalDay(w) ? 1 : 0))
parJour(t)     = ceil(reste / left / 5) * 5
suggereAllege  = non light(w) et t >= w+3 et parJour > 2*goalDay(w)
minuteur       = ceil(secondes écoulées hors pauses / 60), minimum 1
```

Un changement d'objectif vaut à partir de la semaine en cours, les semaines closes gardent le leur.

### Jeux de cas (objectif 210, Europe/Paris UTC+1, semaine du lun. 7 au dim. 13 déc. 2026)

| # | Situation | Résultat attendu |
|---|---|---|
| 1 | 30 min lun. 22:20, rien d'autre. t = lun. | D=30, W=30, reste 180, left=6, parJour=30 |
| 2 | Lun. : 10 min puis 20 min | D=30, 2 séances, présence vraie |
| 3 | Fin mar. 00:20 (début 23:50 lun.), 30 min | day = lun. 7 déc., D(lun.)=30 |
| 4 | Fin mar. 03:59 puis fin mar. 04:00 | lun. 7 déc. puis mar. 8 déc. |
| 5 | 4 min un jour | D=4, présence fausse, W +4 |
| 6 | 5 min un jour | présence vraie |
| 7 | W=210 puis W=209 | accomplie vrai puis faux |
| 8 | Allégée avec objectif 210, puis 175 | goalEff 105, puis 90 (87,5 arrondi à 90) ; goalDay 15 |
| 9 | Séance Paris lun. 22:00, puis New York (UTC−5) lun. 20:00 | Les deux day = lun. 7 déc. ; D=60 si 30+30 |
| 10 | Sam. 12 déc., ajout de 25 min au jeu. 10 | D(jeu.)+25, W+25 |
| 11 | Ajout au sam. 28 nov. (15 jours en arrière) depuis l'accueil | Refusé ; accepté via historique avec confirmation, semaine du 23 nov. recalculée |
| 12 | Suppression d'une séance de 30 min qui faisait W=210 | W=180, accomplie faux, aucun message |
| 13 | Saisie de 300 min | Confirmation « 5 h » ; corrigée à 30, W −270 |
| 14 | Jours présents : 1, 2, 4, 5, 7, 8, 10, 11, 13 déc. + 3 min le 30 nov. ; t = 13 déc. | window14 = 9 (le 30 nov. est dans la fenêtre mais 3 min < 5) |
| 15 | Jeu. 10 matin, W=120 | reste 90, left=4, parJour=25 |
| 16 | Sam. 12, W=20, D(sam.)=0 | reste 190, left=2, parJour=95 > 60 : suggereAllege vrai. Allégée : reste 85, parJour=45 |
| 17 | Mercredi, objectif passé à 140 | W(courante) jugée sur 140 ; semaine précédente reste sur 210 |
| 18 | 40 min d'audio sans page | W +40, aucune progression de page |
| 19 | 15 min « Autre lecture » | W +15, aucun livre modifié |
| 20 | Fin dim. 23:50, puis fin lun. 01:30 | Les deux dans la semaine du 7 au 13 |
| 21 | Deux taps à 20 min sur le même livre en 3 s | Une seule séance, toast « Déjà noté » |
| 22 | Minuteur 34 min 20 s, pause de 5 min exclue | 35 min (34 min 20 s hors pause arrondi au-dessus) |

## 3. Saisie en moins de 10 secondes

**Parcours standard : 2 touchers, 4 à 5 s.**
1. Accueil, bouton fixe « J'ai lu » (touché 1, zone du pouce, 56 pt).
2. Feuille « Combien de temps ? » : 3 puces 10, 20, 30 min (touché 2 : la puce enregistre immédiatement). La puce la plus proche de la médiane des 7 dernières séances est pleine, les deux autres sont cerclées. Première utilisation : 20 min pleine. « Autre » ouvre un sélecteur par 5 min (3 à 4 touchers).
3. Confirmation de 6 s, qui s'arrête dès qu'on la touche.

**Maquette textuelle de la feuille.**
```
[poignée]
Le Fondateur  >                  (puce livre, dernier livre lu, touchable)
Combien de temps ?
[ 10 ]  [ 20 ]  [ 30 ]           (cibles 56 x 56 pt, pleine = suggestion)
Autre durée    Un autre jour
Lancer un minuteur
```
États : sans livre en cours, la puce affiche « Autre lecture ». Au-delà de 120 min : feuille de confirmation. Échec d'écriture : « Impossible d'enregistrer. Réessaie, ou exporte tes données. »

**Confirmation (facultatifs, jamais requis).**
```
Noté.
20 min aujourd'hui, 135 sur 210 cette semaine.
Page atteinte   [ 160 ]          (pavé numérique, préremplie avec la dernière page)
Support         Papier | Liseuse | Audio       (dernier support retenu)
Lecture         Fluide | Dense | Laborieuse    (texte, sans emoji)
Annuler la séance
[barre fine de 6 s]
```
Page saisie : la fiche du livre se met à jour et la ligne devient « Le Fondateur, page 160 ». Retour automatique à l'accueil à la fin des 6 s.

**Minuteur facultatif.** Lien discret sous la feuille et sous le bouton d'accueil. Écran : durée écoulée en grand, « Pause », « Terminer ». L'état se stocke par horodatages (début, pauses), donc survit à la fermeture de l'app. À la réouverture : « Minuteur lancé à 22:15. 35 min écoulées. Les noter ? » avec un sélecteur. « Terminer » mène à la confirmation.

**Un autre jour.** Ligne « Un autre jour » : puces Hier, Avant-hier, sélecteur de date borné à 13 jours.

## 4. L'accueil

**Hiérarchie, du haut vers le bas, identique dans tous les états.**
1. Ligne de date et réglages (petite).
2. Phrase du moment, en serif, 1 à 2 lignes. C'est le seul texte variable.
3. Carte Rythme : anneau de la semaine en minutes (W sur objectif), à droite « X jours sur 14 » et 14 points (aujourd'hui ouvert, jamais rouge), ligne « reste » ou « accomplie ».
4. Carte conditionnelle (rattrapage d'hier, suggestion allégée) : une seule à la fois.
5. Livre en cours, compact : couverture 48 pt, titre, page. Touché : fiche.
6. Bouton « J'ai lu » fixe au-dessus de la barre d'onglets, plus lien « Lancer un minuteur ».

Sortent de l'accueil : cercle de livre, tuiles, estimation de fin.

**Microcopie** (tutoiement, aucun point d'exclamation, aucun emoji).

| État | Message |
|---|---|
| Matin, rien lu | « Bonjour Leroy. Cette semaine : 85 min sur 210. » |
| Avant l'heure habituelle | « Ta séance habituelle est vers 22:15. D'ici là, rien à faire. » |
| Soirée tardive | « Il est 22:40. Cinq minutes comptent aussi. » |
| Matin, rythme à tenir | « 25 minutes par jour suffisent à tenir la semaine. » |
| Après séance, reste | « Séance notée. Il reste 75 min d'ici dimanche. » |
| Après séance | « Noté. 30 min aujourd'hui, 135 sur 210 cette semaine. » |
| Après séance, avec page | « C'est enregistré. Le Fondateur, page 160. » |
| Première séance | « Première séance notée. Le rythme commence ici. » |
| Journée accomplie | « Journée tenue : 32 min. Demain repart d'une page blanche. » |
| Semaine accomplie | « Semaine accomplie : 3 h 45 de lecture. Les minutes en plus restent dans ton cumul. » |
| Objectif atteint tôt | « Objectif atteint dès jeudi. Tu peux lire pour le plaisir, rien n'est à rattraper. » |
| Semaine non accomplie (lundi) | « Semaine du 7 au 13 déc. : 2 h 05 sur 4 jours, 3 citations notées. Une semaine plus légère. » |
| Semaine allégée active | « Semaine allégée : 105 min suffisent. Elle compte autant. » |
| Suggestion d'allègement | « Cette semaine est chargée. L'alléger à 105 min la rendrait atteignable. » |
| Rattrapage d'hier | « Rien noté hier. Tu as lu sans le noter ? » (10, 20, 30 min, Non) |
| Rattrapage ajouté | « Séance ajoutée à mercredi 9 déc. » |
| Retour après 1 jour | « Hier est passé. Aujourd'hui, 10 minutes suffisent pour reprendre. » |
| Retour après 3 jours | « Ta semaine est ouverte : 210 min restent possibles. » |
| Retour après 3 jours, seuil | « Un seuil de 5 minutes compte comme une séance. » |
| Retour après 3 jours, livre | « Tu en étais page 142. Une page suffit pour reprendre. » |
| Retour après 10 jours | « Bon retour, Leroy. Ta semaine démarre, tout reste possible. » |
| Retour après 10 jours, bilan | « Tu as lu 3 h 20 sur les 14 derniers jours. On reprend à 10 minutes ? » |
| Retour après 10 jours, objectif | « Ton objectif de 30 min te convient-il encore ? Tu peux le baisser sans rien perdre. » |
| Baisse d'objectif | « Trois semaines sous la moitié de l'objectif. Passer à 20 min par jour ? » |
| Suppression | « Séance supprimée. Annuler » |
| Rappel mal placé | « Tu lis plutôt vers 21:10. Décaler le rappel à cette heure ? » |

Absence : le message de retour remplace la phrase du moment, jamais ne s'y ajoute. Aucun compteur de jours d'absence n'est affiché.

## 5. Le rappel

**Un seul**, configuré par intention d'implémentation (Gollwitzer et Sheeran 2006, d = 0,65, cité dans le focus group) : trois champs dans une phrase à compléter.

> Après [le dîner], [sur le canapé], je lis [20 minutes] vers [21:30].

« Après quoi » : puces (le dîner, le coucher, le déjeuner, le trajet) et texte libre. « Où » : puces et texte libre. « Quand » : heure, défaut 22:00, tous les jours (jours modifiables). Le même texte s'affiche dans Réglages > Rappel.

**Contenu.** Une citation du jour tirée de tes citations (avec livre et page, jamais répétée sous 30 jours), sinon l'une de 5 phrases neutres (« Le livre est là où tu l'as laissé. »). Aucune mention de rythme, de série ou de retard.

**Décalage en un geste.** Chaque rappel natif iOS (Rappels, Agenda) propose le report depuis l'écran verrouillé ; c'est le geste de repli (à vérifier sur l'iPhone). En mode push (v1.1), le toucher de la notification ouvre l'accueil avec 4 puces : +30 min, +1 h, ce soir 22:00, demain.

**Contraintes réelles des PWA iOS** (WebKit, « Web Push for Web Apps on iOS and iPadOS » et « Badging for Home Screen Web Apps », lus le 13 déc. 2026).
- Push : app installée sur l'écran d'accueil, iOS 16.4 ou plus, manifeste standalone, permission demandée après un toucher, abonnement Web Push.
- Il faut un serveur émetteur : la PWA ne peut pas programmer de notification locale. L'API Notification Triggers est abandonnée côté Chrome et absente de Safari.
- Aucune tâche de fond.
- Badge d'icône (`setAppBadge`) possible seulement app ouverte ou pendant un push, donc périmé hors push : pas de badge en v1.

**Décision.**
- **v1, repli honnête, fiable sans serveur** : bouton « Ajouter à mon agenda ». Il génère un fichier .ics (événement quotidien `RRULE:FREQ=DAILY`, alarme `VALARM` à l'heure choisie, titre = la phrase d'intention). Instructions affichées : toucher le fichier, « Tout ajouter », choisir l'agenda. Limite annoncée : la notification n'affiche pas la citation du jour, et son lien ouvre Safari, pas l'app (ouvrir Verso depuis l'icône).
- **Alternative v1** : Raccourcis > Automatisation > Nouvelle > Heure de la journée > heure > Tous les jours > Exécuter immédiatement > Afficher la notification (texte libre). À tester sur l'iPhone, pas vérifié ici.
- **v1.1, optionnel** : Web Push via un relais minimal (fonction Edge Supabase déclenchée par pg_cron). Le relais stocke l'abonnement, l'heure et le fuseau, rien d'autre. Il envoie un push vide ; le service worker lit IndexedDB et compose la notification avec la citation, qui ne quitte donc jamais l'appareil. Si une séance est déjà notée, l'app prévient le relais d'ignorer le jour ; sinon la notification affiche « Séance du jour déjà notée. »

## 6. Récompenses

Seul, sans audience ni rival, le levier fiable est la preuve visible de son propre cumul. Trois moments, rien d'autre.

| Moment | Contenu | Pourquoi |
|---|---|---|
| Clôture de semaine (lundi, 1ère ouverture) | Carte unique : minutes, jours de présence, livres touchés, citations notées. Accomplie : ton chaleureux. Non accomplie : même carte, même sobriété, sans mot d'échec. | Un bilan hebdomadaire de l'effort réel remplace la série. Silverman et Barasch 2023 (focus group) : une série brisée dégrade la motivation, indice issu d'expériences courtes. |
| Mur de couvertures | Chaque livre terminé ajoute sa couverture à l'étagère de l'année, avec séances, heures et citations du livre en 3 lignes. | Preuve cumulative qui ne peut que croître. Le focus group retient Lithub comme réserve sur la gamification : ici la récompense est le livre. |
| Cumul symbolique | Seuils d'heures lues depuis l'installation (10, 25, 50, 100, 250, 500, 1 000 h) et années côte à côte, sans écart ni jugement. | Donne un horizon pluriannuel à une habitude de 66 jours en moyenne et plus (Lally et al. 2010, un oubli isolé est sans effet significatif). |

Écarté : points, badges, niveaux, série, trophées, confettis, et tout compteur de « mois consécutifs » qui crée une perte.

Hors focus group, à vérifier avant de s'y appuyer : le principe de progrès (Amabile et Kramer, 2011) et la théorie de l'autodétermination (Deci et Ryan) plaident pour un retour de compétence plutôt que des points. Je n'en tire aucune règle chiffrée.

**Garde-fous.** Jamais de perte ni de remise à zéro, aucune comparaison avec d'autres personnes, un moment de récompense par jour au plus, jamais au-dessus de la saisie, animation de 600 ms au plus et supprimée avec « Réduire les animations ». Réglage « Félicitations » : normal, discret (texte seul), aucun.

## 7. Recommandation de lecture par IA

**Déclencheur.** Quand la progression atteint le seuil (défaut 85%, réglable de 70 à 95% par pas de 5) ou à la fin du livre, une **carte** apparaît sur la fiche du livre : « Des pistes pour la suite ? ». Jamais de notification. Rien ne part sans le geste « Voir les pistes ».

**Aperçu avant envoi.** L'écran liste exactement ce qui part : titre et auteur du livre, ma note, mes 5 dernières notes (280 caractères au plus chacune), mes centres d'intérêt, mes 10 dernières réactions avec motif. « Envoyer » ou « Annuler ». Chaque envoi s'inscrit au journal des envois.

**Non envoyé** : la bibliothèque. L'IA propose 8 candidats, l'app filtre localement lus, possédés et abandonnés (titre et auteur normalisés).

**Ce qui revient.** Par candidat : titre, auteur, 2 phrases d'explication, identifiants des notes citées. L'app affiche **le texte réel de mes notes** à partir des identifiants, pas la reformulation du modèle. Sans note valide, l'explication se limite au centre d'intérêt, étiqueté comme tel. Maximum 3 titres affichés, « Rédigé par IA » sur la carte, lien vers la page Open Library ou Google Books (jamais un lien d'achat).

**Vérification.** Chaque candidat est contrôlé par ISBN, sinon titre et auteur, dans Open Library puis Google Books (similarité du titre d'au moins 0,8, auteur concordant). Échec : écarté. Moins de 3 valides : on affiche les valides. Aucun : « Pas de piste fiable cette fois. » et un seul nouvel essai.

**Centres d'intérêt.** 1ère ouverture : jusqu'à 5 puces sur 12 genres plus deux champs « J'aime » et « J'évite » (140 caractères). Plus tard : Réglages > Centres d'intérêt, et une question à chaque livre terminé : « Ce livre a déplacé tes envies ? » avec « Modifier ».

**Réaction.** Garder (entre dans « À lire »), Écarter avec un motif en une puce (déjà lu, pas mon genre, pas maintenant, trop long), « Déjà lu » (ajouté aux lus, sans dates). Apprentissage : les 10 dernières réactions avec motifs sont envoyées à chaque demande ; après 3 écartements pour le même motif, Verso propose de modifier les centres d'intérêt. Aucun modèle n'est entraîné.

**Mode sans IA** (réglage « Recommandations » désactivé, défaut tant que le consentement n'est pas donné) : la carte propose 3 livres de ma pile « À lire », classés par étiquette partagée, même auteur ou durée proche, avec le critère affiché (« même auteur »).

## 8. Première ouverture (4 écrans, moins de 90 s)

| # | Écran | Contenu | Défaut |
|---|---|---|---|
| 1 | « Combien de temps par jour ? » | Puces 15, 20, 30, 45 min. Ligne : « Une semaine chargée se déclare en un geste. » | 30 min |
| 2 | « Quand lis-tu ? » | La phrase à compléter (après quoi, où, quand) et « Ajouter le rappel à mon agenda » (.ics), « Plus tard » | Après le dîner, canapé, 22:00 |
| 3 | « Ce que tu aimes lire » | 5 puces maximum, interrupteur « Pistes de lecture par IA » désactivé | Aucun intérêt, IA désactivée |
| 4 | « Ton livre en cours » | Recherche titre ou ISBN, scan, « Je n'ai pas de livre en cours » | Passer |

Chaque écran a « Passer ». Pas de compte, pas de demande de permission. Fin : arrivée sur l'accueil avec « J'ai lu » et « Tu as lu aujourd'hui ? ». Verso demande le stockage persistant (`navigator.storage.persist()`) en silence.

## 9. Les 10 risques d'abandon à 3 semaines

| # | Risque | Réponse de Verso |
|---|---|---|
| 1 | Oublier de noter | Saisie en 2 touchers, rattrapage d'hier en 1 toucher. |
| 2 | Un jour manqué fait tout lâcher | Aucune série, cumul hebdomadaire, message de retour valorisant. |
| 3 | Semaine chargée | Semaine allégée, suggérée dès le jeudi si parJour dépasse le double du jour. |
| 4 | Objectif trop haut | Baisse proposée après 3 semaines sous 50% ; changement sans perte. |
| 5 | Rappel qui devient du bruit | Un seul. Si 5 rappels de suite sont suivis d'aucune séance sous 2 h, proposition de caler l'heure sur la médiane des séances. |
| 6 | Pas de livre qui accroche | Abandon assumé en 1 toucher ; après 3 jours sans livre en cours, « Choisis-moi un livre » dans la pile. |
| 7 | App trop chargée | Accueil à 6 éléments, le reste en second niveau, Mode simple. |
| 8 | Lassitude des récompenses | Clôture de semaine qui change de données chaque lundi, mur de couvertures, réglage Félicitations. |
| 9 | Perte de données de la PWA | Stockage persistant demandé, export à tout moment, rappel d'export une fois par mois. |
| 10 | Le suivi remplace la lecture | Pas de vitesse, pas de prédiction, minuteur facultatif ; réglage « Masquer les chiffres » qui garde seul le bouton « J'ai lu ». |

## 10. Événements journalisés localement

Table IndexedDB `events` (id, ts UTC, tz, nom, données), conservée 24 mois, exportable avec le reste, **jamais envoyée**. Seule exception : le journal des envois IA, consultable, qui trace chaque appel externe.

| Famille | Événements (données) |
|---|---|
| Sessions | `session_save` (id, minutes, support, livre, avec page, avec lecture, source saisie/minuteur/rattrapage, nb de touchers, durée de saisie en ms, jours en arrière), `session_edit` (champs), `session_delete`, `session_restore`, `session_duplicate_blocked`, `timer_start`, `timer_pause`, `timer_resume`, `timer_recovered` |
| Rythme | `goal_set` (ancien, nouveau), `light_week_set`, `light_week_unset`, `light_week_suggested` (accepté ou non), `goal_lower_suggested` (accepté ou non), `day_accomplished`, `week_viewed` (semaine, W, objectif, accomplie, après coup) |
| Accueil | `app_open` (entrée : icône, rappel, fichier), `home_view` (état, jours d'absence), `catchup_shown`, `catchup_answered` |
| Rappel | `reminder_set` (après, où, heure, jours), `reminder_ics_exported`, `reminder_shortcut_guide_opened`, `reminder_time_suggested` (accepté ou non), `push_permission` (demandée, accordée, refusée), `push_received`, `push_clicked`, `push_snooze` (durée) |
| Récompenses | `reward_shown` (type), `reward_dismissed`, `reward_setting_changed` |
| Livres | `book_started`, `book_finished` (séances, minutes, jours), `book_abandoned` (page) |
| Reco IA | `reco_card_shown` (livre, %), `reco_preview_opened`, `reco_sent` (taille, hachage du contenu), `reco_result` (reçus, vérifiés, affichés), `reco_reaction` (garder, écarter, déjà lu, motif) |
| Parcours | `onboarding_step` (n, passé ou non), `interests_set`, `settings_changed` (clé), `export_done`, `import_done`, `storage_persist` (résultat), `rhythm_review_opened` |

La revue du rythme (onglet Bilan) lit ces événements : heure médiane des séances, jours les plus tenus, minutes par support, semaines accomplies sur les 8 dernières (« 6 sur 8 »), temps moyen de saisie. Aucun score.

## Variante : objectif en pages (v1.1)

- L'objectif hebdomadaire a une unité, `min` (par défaut) ou `pages`, portée par chaque entrée de `goalHistory` : `{ fromWeek, weekly, unit }`. Sans `unit`, c'est `min` : les anciennes données et sauvegardes restent valides.
- Une semaine se mesure toujours dans l'unité qu'elle avait. Un changement d'unité prend effet le lundi suivant, jamais en cours de semaine. Les semaines passées gardent leur objectif et leur unité.
- Chaque séance garde ses minutes (obligatoires) et peut porter `pages` (entier 1 à 2000). Les pages sont saisies, sinon déduites de la page atteinte moins la dernière page connue du livre. Jamais estimées à partir des minutes.
- En semaine « pages », une séance sans pages vaut 0 : l'app le dit avant l'enregistrement. Une séance audio ne compte pas en pages.
- La présence (jour lu, fenêtre « X sur 14 ») reste fondée sur les minutes : changer d'unité ne casse pas la régularité.
- Semaine allégée : la moitié de l'objectif, arrondie à 5, dans l'unité de la semaine. Rattrapage, doublons, cumul d'heures : inchangés, en minutes.
- Objectif de départ proposé en pages : moyenne des 4 dernières semaines closes avec pages notées (arrondie à 10), sinon 100.
