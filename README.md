# Stats Stats

Application mobile autonome de musculation et nutrition. [Ouvrir la version GitHub Pages](https://aure300397-bot.github.io/Stats-Stats/).

## v2.6.5 · Fusion automatique du journal privé

La synchronisation conserve une base commune locale liée au compte et fusionne les modifications indépendantes : séances par identifiant, modèles par identifiant, pesées par date, préférences par champ et activités Garmin par identifiant. Les suppressions sur une copie sont respectées si la donnée n'a pas été modifiée de l'autre côté. Les modifications incompatibles de la même donnée restent à arbitrer ; le choix ne remplace plus un journal entier, sauf anomalie de révision ou sauvegarde distante disparue. Les deux copies restent intactes pendant l'arbitrage. Les sauvegardes peuvent être exportées dans les réglages, puis réimportées manuellement.

La première fusion d'une ancienne version sans base commune détaillée conserve les éléments présents dans chaque copie, sans prétendre reconnaître les anciennes suppressions. Les réimportations Withings privilégient les dates de mesure et les corrections manuelles ; Garmin conserve les données disponibles, les nuits récentes et les tracés déjà importés. La préférence de partage ne s'étend pas en cas de consentement ambigu. Les identifiants de connexion restent hors du journal. Les conflits de révision serveur sont retentés automatiquement, sans contourner le contrôle d'accès, et les fusions entrantes attendent la fin d'une saisie. Si le quota local est atteint, la base légère reste utilisable ; aucune migration Supabase n'est requise.

Cache hors ligne `stats-stats-v2.6.5-cloud`.

## v2.6.4 · Reconnexion sans activation intermédiaire

Les boutons Connecter et Actualiser reviennent directement au journal après une autorisation existante ou nouvellement obtenue, sans repasser par « Activer dans Stats Stats ». La première activation sur l’appareil conserve sa confirmation. Un accès réellement révoqué doit toujours être renouvelé auprès du fournisseur. Le menu Gérer reste accessible pour renouveler, suspendre ou supprimer volontairement une connexion.

Les routes de synchronisation sont distinctes des écrans de gestion. En cas de perte du fragment d’URL lors du passage par l’authentification du relais, Withings utilise, comme Garmin, la clé publique éphémère de secours. La clé privée et les identifiants d’activités restent hors de la requête. Si les informations de transfert sont toutes perdues, le journal retente une fois automatiquement. En cas de nouvel échec, il signale l’interruption sans désactiver la connexion. Les protections de profil et de liaison sont inchangées.

Cache hors ligne `stats-stats-v2.6.4-connexions`.

## v2.6.3 · Connexions Studio et signal de repos

À la fin naturelle d’un minuteur, un écran rouge « GO · Repos terminé » s'affiche pendant trois secondes, avec une double vibration si le navigateur la permet. Un toucher le ferme immédiatement. Passer, annuler ou prolonger le repos ne déclenche pas le signal. Dans le minuteur, l’activation facultative des notifications permet une notification système lorsque le navigateur continue le décompte en arrière-plan. Android peut suspendre l’application lorsqu’elle est fermée ou l'écran verrouillé : l'émission à l'heure exacte n'est pas garantie. L’échéance est revérifiée au retour.

Les pages de gestion du relais Withings et Garmin reprennent les couleurs et le logo Studio, avec le mode jour/nuit du profil. Les autorisations, clés et transferts privés sont inchangés. Les pages officielles des fournisseurs ne sont pas modifiées.

Cache hors ligne `stats-stats-v2.6.3-repos`.

## v2.6.2 · Volume des deux profils

Le cycle de 11 semaines conserve ses dates et son repère de semaine, mais ne plafonne plus le nombre de séries des premières semaines. Les quatre séances de référence proposent chacune 20 séries de travail (80 par semaine), abdominaux compris. Haut A et Haut B conservent leur volume complet ; Bas A ajoute une série à la presse à cuisses, aux mollets debout et aux relevés de jambes ; Bas B ajoute une série au leg extension et aux relevés de jambes.

La migration du premier profil ajuste uniquement les séries des exercices de référence encore au nombre d’origine. Les autres réglages, modèles archivés, séances enregistrées, brouillons, charges, mesures et connexions sont conservés. Une personnalisation du volume peut donner un autre total. Le deuxième profil conserve son Haut du corps de 20 séries, passe à 20 séries au Bas du corps (leg curl et leg extension : +1 chacun) et à 17 séries au Full body (développé couché et rowing : +1 chacun), gainage compris. Les 20 à 25 min de cardio du Full body et le cardio facultatif restent inchangés. La même migration ciblée conserve les autres personnalisations et données. Le volume prévu n'est pas une obligation de terminer toutes les séries si la récupération est insuffisante.

Cache hors ligne `stats-stats-v2.6.2-volume`.

## v2.6.1 · Onglet Stats allégé

La liste générale « Dernières séances » et les compteurs « Volume total » et « Séries totales » disparaissent des Stats personnelles. Un appui sur un point de la courbe affiche les cinq dernières séances de l’exercice sélectionné. Un second appui sur ce point referme la liste. L’historique reste accessible dans Séance. Le bilan de la semaine, les courbes par exercice et les cinq dernières séances du profil partenaire restent disponibles.

Cache hors ligne `stats-stats-v2.6.1-stats`.

## v2.6 · Forme, bilan hebdomadaire et programme de recomposition

L’onglet Forme rassemble la récupération, Garmin et les scores disponibles sur sept jours. Le graphique laisse les jours sans mesure vides. Les réglages du programme sont accessibles dans Séance → Modifier. La vue du partenaire reste dans Stats.

Dans Stats, le bilan s’affiche directement après les moyennes sur sept jours. Les flèches permettent de parcourir les semaines du cycle. Le compteur retient chaque modèle de musculation réalisé une fois, avec le cardio indiqué séparément. Séance conserve les coches et l’historique, sans le bandeau ni le raccourci Nutrition.

Le Haut du deuxième profil inclut deux séries de Pec Fly et deux séries de crunch à la machine. Le minuteur prend en charge les repos en minutes et secondes.

Pour le profil de recomposition, le volume reste stable dès la première semaine. Les modèles Haut du corps (20 séries) et Bas du corps (18 séries) ne contiennent plus de cardio. La presse à fessiers reste dans le Full body (15 séries dont 3 de gainage, puis 20 à 25 minutes de cardio). Une quatrième séance de cardio de 30 à 40 minutes est facultative. Au-delà de 10 % de la charge précédente, le changement de charge doit être manuel.

Les modèles personnalisés conservent leurs exercices et leurs séries, à l’exception des blocs cardio prédéfinis du Haut et du Bas. Les totaux peuvent donc différer pour ces modèles. Les séances enregistrées et les charges ne sont pas réécrites.

Cache hors ligne `stats-stats-v2.6-forme`. Tests locaux avec `node --test tests/*.cjs`.

## v2.5.1 · Quatre séances et synchronisation Garmin

Les quatre modèles actifs du deuxième profil sont affichés dans le même ordre dans **Programme** et **Séance** : Haut du corps, Bas du corps, Full body / cardio, Cardio uniquement. Le modèle Full body léger est archivé lors de la migration ; séances enregistrées, exercices personnalisés, semaine et connexions sont conservés. Le compteur musculaire demeure à trois séances, le cardio est suivi séparément.

La synchronisation Garmin transmet aussi la clé publique éphémère au relais, pour résister à la perte du fragment d’URL lors du passage par l’authentification. Aucun identifiant d’activité ni clé privée n’est ajouté à la requête ; un transfert interrompu revient dans Stats Stats sans désactiver la connexion. Le relais privé doit être mis à jour en parallèle.

Cache hors ligne `stats-stats-v2.5.1-recomposition`.

## v2.5 · Programme de recomposition

Trois séances de musculation (Bas, Haut, Full body) avec respectivement 10–15, 10–15 et 20–25 minutes de cardio adaptable ; un Full body léger facultatif et une séance Cardio seule accessible en complément ou à la place de l'option. Objectif : développer les muscles et réduire la masse grasse, sans fixer de cible de poids. Le cycle de 11 semaines conserve ses paliers de volume.

Dans Séance, touche **Choisir le cardio** ou **Changer de variante** avant de valider la première série du mouvement. Les choix sont enregistrés sous leur vrai nom, sans mélanger les historiques. Les tractions et dips assistés enregistrent l'assistance en kg ; la diminution de l'assistance peut refléter une progression. Aucune augmentation automatique ni 1RM/tonnage n'est proposé pour ces mouvements. Le rappel léger utilise des charges ajustées manuellement et ne sert pas de référence pour une hausse automatique lors du programme principal.

La migration du deuxième profil conserve identifiants, séances passées, mesures, connexions, date et semaine du programme. Les modèles précédemment personnalisés sont archivés et les autres modèles personnels conservés. Le premier profil conserve son programme. Les abducteurs sont associés aux fessiers dans l'indice ; les adducteurs sont approximés comme travail indirect des quadriceps/fessiers car le modèle ne dispose pas d'une zone dédiée.

Cache hors ligne `stats-stats-v2.5-recomposition`. Tests `node --test tests/*.cjs`.

## v2.4 · Charge et répétitions du jour

Au lancement, les chiffres verts correspondent à la proposition de la série en cours. Les champs sont modifiables. Une valeur saisie différente retrouve la couleur du texte. Seule la validation d’une série l’ajoute au bilan. Une charge inconnue reste à saisir. Le cardio et les durées sont inchangés.

Le calcul utilise les résultats du profil actif et les estimations de début de séance. Les seuils reprennent les catégories de l’application et constituent des choix de conception. Pour chaque exercice, l’application retient la catégorie la plus prudente entre la forme générale et les muscles principaux évalués (coefficient de sollicitation de 0,75 ou 1).

- À partir de 82/100, la progression décrite ci-dessous est possible. La forme seule ne déclenche aucune hausse.
- De 60 à 81, en cas de fatigue musculaire légère déclarée ou sans estimation générale, la proposition conserve la charge et les répétitions de la dernière séance comparable, dans la plage prévue.
- Sous 60 ou en cas de fatigue générale déclarée, de courbatures ou de forte fatigue signalée sur un muscle sollicité, la proposition revient au bas de la plage à charge inchangée. Ajuste librement les valeurs.
- Un dernier effort déclaré à l’échec ou une interruption de plus de 21 jours sur l’exercice suspend aussi la progression. Les résultats datés dans le futur sont ignorés.
- Les réponses au questionnaire actualisent les exercices encore intacts. Une correction dans l’historique ne change aucune série. Les suggestions restent dans le brouillon local et sont retirées à l’enregistrement.

Cache hors ligne `stats-stats-v2.4-guidance`. Tests avec `node --test tests/*.cjs`.

## v2.3 · Bilan hebdomadaire

Dans **Stats → Moyennes sur 7 jours**, touche **Bilan hebdomadaire**. L’entrée apparaît au démarrage du programme. Elle ouvre la dernière semaine terminée, ou la première semaine en cours. Les flèches permettent de parcourir les semaines depuis la date de départ, y compris au-delà de onze semaines. En mode manuel, les dates remplacent le numéro du cycle. Les moyennes affichées au-dessus restent glissantes sur sept jours.

Le bilan est recalculé localement pour le profil actif. Il ne modifie ni le journal, ni la forme, ni les charges. Il ne fait pas partie des données envoyées à l’observateur. Il utilise les séances, les mesures et les nuits encore disponibles. Une correction du journal, une nouvelle synchronisation ou un changement du programme actif peut donc modifier les bilans antérieurs.

- Une séance prévue est validée une seule fois par semaine pour chaque modèle actif obligatoire avec au moins une série en répétitions. Les séances supplémentaires restent dans le journal et dans le volume. Les dates colorées indiquent toutes les séances enregistrées.
- Le volume additionne les charges saisies multipliées par les répétitions. Il exclut les durées. Le cardio en minutes est affiché séparément. Le volume évolue aussi avec le nombre de séances et le choix des mouvements.
- Chaque mouvement avec charge peut compter pour un record par semaine si son meilleur 1RM estimé dépasse son record antérieur. Sa première date sert de référence. Les mouvements au poids du corps et les exercices identifiés comme assistés sont exclus.
- **Sur 4 séances** retient les exercices pratiqués sur la période avec quatre dates comparables, une charge uniforme par séance, un nombre de séries et une cible identiques. Une interruption de plus de 21 jours, une série manquante ou un maintien volontaire exclut la comparaison. À charge identique, quatre totaux égaux donnent « Stable ». Une baisse exige deux totaux consécutifs inférieurs aux deux premiers. Pour progresser, il faut plus de répétitions à charge égale ou une charge supérieure sans perdre de répétitions entre la première et la dernière séance. Le détail reste replié et les cas ambigus sont omis.
- Pour chaque indicateur corporel, les doubles pesées sont moyennées par date, y compris dans les tendances sur 14 jours. Un écart hebdomadaire exige au moins trois dates par période, ou trois nuits pour le sommeil. Une semaine incomplète est comparée aux mêmes jours de la précédente. Le profil de recomposition met en avant la masse grasse et les performances sans fixer de cible de poids.
- Le conseil est une règle de lecture des observations. Une diminution du sommeil moyen d’au moins 30 minutes passe avant les variations d’exercice. Aucun lien de causalité n’est déduit. Les seuils de comparaison sont des choix d’affichage.

Le cache hors ligne passe à `stats-stats-v2.3-weekly`. Aucun changement de schéma, de service externe ou de consentement. Tests avec `node --test tests/*.cjs`.

## v2.1 · Croquis vivant et tableau de bord
Les cartes des profils se trouvent dans Stats. Le partenaire peut partager séparément son score de forme et ses indicateurs Garmin depuis Réglages → Compte et synchronisation. Le chargement indique le service en cours.


Chaque profil affiche sa silhouette de face, dans un cadre indépendant. Les cinq zones corporelles sont tactiles. La récupération utilise des dégradés sur six groupes visibles de face. Les douze groupes restent accessibles dans la liste. Les calculs sont inchangés.

## v2.0 · Studio

La version 2.0 succède à la v18.3 et ouvre la nouvelle numérotation de Stats Stats.

Les onglets Séance, Programme, Nutrition, Stats et Corps gardent leur ordre. Le minuteur et les réglages restent en haut. Dans **Réglages → Mode nuit**, le choix est mémorisé par profil sur cet appareil. Le mode clair est sélectionné au premier lancement de Studio.

Dans **Corps**, les vues globale et par zone montrent la moyenne d’aujourd’hui et des six jours précédents. Chaque indicateur utilise uniquement les jours renseignés, avec le même poids pour chaque jour. Les doublons sont moyennés par jour. Pour le muscle, seule l’unité de la dernière mesure disponible dans la semaine est retenue. L’IMC est calculé à partir du poids moyen et de la taille. Un tiret indique une valeur indisponible. Les entrées quotidiennes restent intactes.

La carte **Mes tendances et mon activité** se trouve maintenant dans **Stats**, juste après Garmin. Elle reste ouverte et affiche les écarts sur deux périodes de 14 jours ainsi que les activités importées sur sept jours. La consultation de profil reprend cette carte entre les moyennes et les séances. Le nombre d’activités est partagé sans dates ni tracés. Un ancien résumé indique que le nouveau bilan est attendu.

Chaque profil utilise sa propre esquisse, masculine pour le profil 1 et féminine pour le profil 2. Le choix dépend du profil actif et reste le même après un changement de prénom. Les silhouettes dessinées de face et de dos servent à repérer les zones corporelles, les groupes travaillés en séance et les douze groupes suivis dans Stats. Le tracé arrondi passe par chaque mesure sans dépasser les valeurs extrêmes entre deux points. Dans **Corps**, les 90 derniers jours sont sélectionnés à l’ouverture. Toucher un point affiche les mesures du jour. Le bouton **Moyenne 7 j** ramène aux moyennes. **Voir plus** donne accès aux relevés plus anciens.

## v18.3 · Nutrition individualisée

Dans **Nutrition**, choisis **Entraînement** ou **Repos** : chaque profil dispose d'exemples de menus distincts, de recettes et de quantités de référence adaptées à son programme. Les menus sont des idées de repas, non des prescriptions d'apports journaliers. L'onglet **À deux** donne accès aux mêmes plats sur les deux profils, avec les quantités propres à chacun ; les déjeuners et dîners des menus de même numéro suivent également cette logique.

Touche **Modifier** pour renseigner ton propre repère protéique et, facultativement, un repère énergétique pour chaque type de journée. Les repères protéiques existants (100 g et 160 g par défaut selon le programme) restent modifiables. Aucune cible énergétique n'est déduite automatiquement des mesures ou de l'activité. Touche un plat, ajuste les ingrédients, puis **Mémoriser mes portions** : le choix, propre au profil et au type de journée, est conservé et les totaux des menus se recalculent. **Rétablir les portions proposées** efface seulement cette personnalisation.

Le volet **Mes tendances et mon activité** compare des moyennes corporelles de deux périodes consécutives de 14 jours, avec au moins trois dates par période et par mesure. Le muscle n'est affiché en kg que si les mesures sont exprimées en kg. Le nombre d'activités Garmin importées sur sept jours ne représente pas nécessairement toute l'activité. Ces observations n'ajustent ni les repères ni les portions. Aucun suivi de l'ingestion n'est ajouté.

Les réglages et portions sont facultatifs dans les sauvegardes JSON existantes, synchronisés avec le journal privé du profil lorsqu'il est connecté, mais jamais inclus dans la consultation du partenaire. Aucun changement de base Supabase n'est requis.

## v18.2 · Fréquences cardiaques Garmin

La synchronisation Garmin importe la fréquence au repos du jour et jusqu’à 28 jours antérieurs, ainsi que la FC maximale configurée dans les zones générales Garmin (jamais le pic d’activité). À partir de 7 dates antérieures valides, la médiane des 28 derniers jours sert de référence. Les valeurs automatiques priment, les champs manuels sont des secours indépendants. Une référence maximale Garmin conservée reste utilisable pendant 42 jours après son dernier import. Sans paire cohérente, l’estimation de charge repose sur l’historique des séances comparables. Les données restent propres au profil et aux sauvegardes privées existantes ; les références ne sont pas ajoutées au résumé partagé du partenaire.

## v18.1 · Photos et synchronisation privée facultative

Touche ta carte de profil ou ouvre **Réglages → Mon profil**. Choisis une image, ajuste le zoom et la position puis touche **Enregistrer mon profil**. La photo peut aussi être retirée. Le recadrage se fait sur ton téléphone.

Ouvre ton profil habituel sur le téléphone contenant ton journal, puis exporte une sauvegarde dans **Réglages**. Dans **Compte et synchronisation**, touche **Première connexion** pour choisir ton mot de passe personnel sur le relais privé. Reviens dans Stats Stats et connecte-toi avec l’adresse réservée à ton profil. Vérifie le prénom et le nombre de séances et de mesures avant de confirmer l’envoi.

La première connexion associe le prénom enregistré en privé à ton journal. Aucun nom ni adresse des membres ne figure dans le code public. Voir les [contrôles d’accès et limites](supabase/README.md).

Une fois connecté, la seconde carte donne accès à la consultation en ligne du partenaire. Chacun active ou retire le partage de son côté. Avec Studio, le partenaire consulte en lecture seule les cinq séances les plus récentes, leurs exercices et charges ainsi que les moyennes sur sept jours du poids, de l’IMC, du muscle et de la masse grasse. Les trois évolutions et le nombre d’activités importées figurent aussi dans le résumé. Si la dernière synchronisation date d’un autre jour, la date du bilan apparaît. La consultation n’utilise jamais les connexions de l’autre compte. La photo et les données de santé ne sont pas publiques. Le propriétaire de la base dispose d’un accès administrateur.

Les modifications sont sauvegardées localement puis synchronisées après enregistrement, à la réouverture et au retour du réseau. Depuis la 2.6.5, les modifications indépendantes sont fusionnées automatiquement ; seules les modifications incompatibles demandent un arbitrage. Une sauvegarde JSON locale ou en ligne peut être exportée. Le journal local reste accessible sur cet appareil après déconnexion.

## Deux profils sur le même téléphone en mode local

Au premier lancement, saisis les deux prénoms puis touche le profil à ouvrir. Le profil 1 suit le programme Prise de masse. Le profil 2 suit le programme Recomposition. Sur une installation existante, ouvre **Réglages → Modifier les prénoms**. Un appui sur la carte de l’autre personne depuis **Réglages** change de profil. Touche la carte active pour modifier ta fiche. L’icône retrouve le dernier profil choisi sur ce téléphone.

Les deux journaux restent séparés sur ce navigateur. Chaque profil garde ses séances, ses charges, ses mesures, ses objectifs et ses réglages de synchronisation. Les prénoms restent locaux et les sauvegardes personnelles incluent le prénom du profil exporté. Les journaux ne sont pas recopiés entre téléphones. Les deux sont consultables par toute personne ayant accès au navigateur. Les profils locaux ne constituent pas une authentification.

Si une fiche sans activité a été remplie dans le premier profil par erreur, la première ouverture du deuxième propose de lui rattacher le prénom, l’âge, la taille et le poids initial. Cette option suppose que le second journal n’existe pas et que le premier n’a ni historique, ni mesure, ni connexion, ni brouillon. Une confirmation est demandée.

La recomposition propose trois séances de musculation (haut, bas, corps entier) espacées d’un jour et une quatrième séance cardio facultative. Le vélo et la marche inclinée se suivent en minutes. Le cardio facultatif ne modifie ni la rotation ni le nombre de séances de musculation validées. Le jour d’activation sert de départ modifiable. Au premier entraînement, choisis tes propres charges et saisis les séries réellement effectuées. Les propositions suivantes partent de ces résultats. Les cinq exemples de menus associent trois repas et une collation. Les réglages du profil permettent d’adapter le repère protéique.

Chaque personne utilise son propre accès au relais et son propre compte Withings. Les invitations sont nominatives. Une personne invitée autorise la lecture de ses propres mesures sans saisir les clés de l’application. Si la connexion change d’identité, la synchronisation se bloque pour éviter de mélanger les journaux. Les sauvegardes de programmes différents ne sont pas interchangeables.

## Prise de masse sur 11 semaines

Le cycle démarre par défaut le mercredi 30 décembre 2026. Touche **Semaine** pour décaler le départ ou fixer une semaine. Avant le départ, la première semaine reste disponible. Après la semaine 11, le dernier volume est conservé.

| Modèle | Jour conseillé | S1–11 |
| --- | --- | ---: |
| Haut A | Mercredi | 20 |
| Bas A | Jeudi | 20 |
| Haut B | Samedi | 20 |
| Bas B | Lundi | 20 |

Les suggestions suivent la dernière séance du cycle enregistrée. Choisis librement une autre séance. Le premier lancement utilise les charges indicatives du programme. Chaque nouvelle séance propose ensuite des charges calculées à partir des séries enregistrées. Les charges seules ne valident pas de série. Le squat libre profond possède son propre historique. La vue guidée propose une série à la fois, des boutons de réglage et un clavier en touchant la valeur. Valide les séries réalisées, puis ouvre Terminer pour enregistrer. Le repos automatique, désactivable, utilise la borne haute des intervalles. Le brouillon et le minuteur sont conservés localement en cas de fermeture. Les anciennes séances restent modifiables sous forme de tableau.

### Progression automatique

Quand la récupération le permet, les séances de musculation du cycle utilisent le dernier résultat du même exercice, y compris si le mouvement figure dans deux séances. Les séances libres et les anciens programmes restent séparés.

- Pour une cible de 3 × 6–8, un résultat de 8, 7 et 6 à 77,5 kg donne une proposition de 8, 7 et 7 à la même charge.
- Après 3 × 8 à 77,5 kg, la proposition passe à 3 × 6 à 80 kg. Au bilan, touche **Garder la charge** si la marge de répétitions ou l’amplitude était insuffisante.
- Si le volume augmente, si une série manque ou si une série est sous la cible, la charge reste stable. En cas de charges différentes, vérifie la suggestion basée sur la plus légère.
- En séance, touche **Palier** pour choisir le pas disponible dans ta salle. La valeur concerne chaque haltère pour les mouvements à deux mains et le lest pour les tractions et les dips. Saisis 0 pour désactiver la hausse. Les relevés de jambes restent par défaut au poids du corps.
- Vérifie les propositions et corrige directement les chiffres si besoin. La séance suivante utilise les performances réellement enregistrées.

## Garmin et récupération

Dans le profil de ton choix, ouvre **Réglages → Garmin → Connecter** et suis le lien vers Garmin Connect pour générer ta clé API personnelle. Saisis-la uniquement sur le relais privé. Le relais chiffre la clé et le jeton et vérifie ton identité. Il ne conserve aucune activité. Chaque profil dispose de sa propre connexion. Le compte ChatGPT utilisé sur le relais privé doit correspondre au profil sélectionné. Un changement de profil local ne change pas le compte du relais. Pour arrêter l’import, utilise **Réglages → Garmin → Gérer**. Tu peux aussi révoquer la clé chez Garmin.

1. Démarre **Musculation** sur le bracelet et ta séance dans Stats Stats. Valide les séries une seule fois dans Stats Stats. Indique éventuellement l’effort ressenti au bilan.
2. Enregistre l’activité Garmin et la séance. L’application tente une synchronisation après l’enregistrement si elle reste ouverte, puis à l’ouverture ou au retour à l’écran, sous réserve de connexion. Si le bracelet n’a pas encore transmis l’activité à Garmin Connect, ouvre **Réglages → Garmin → Actualiser** après son transfert.
3. Dans **Séance → Historique**, ouvre la séance. Les horaires doivent se recouper sans ambiguïté pour une association automatique. Pour une ancienne séance ou en cas de doute, ouvre **Réglages → Garmin → Associer les séances**, sélectionne la séance puis l’activité proposée par date et heure. Utilise **Dissocier** pour corriger une erreur.
4. Touche la courbe pour lire le pouls moyen sur un court intervalle. Les repères violets indiquent l’heure de validation de chaque série. Un fichier sans mesures cardiaques peut donner uniquement un résumé.

La fenêtre d’import couvre 14 jours, dans la limite des 12 dernières activités de musculation parmi 60 activités récentes. Chaque passage traite jusqu’à trois fichiers de courbe manquants. Les activités associées restent enregistrées localement. Les sauvegardes JSON contiennent les mesures et les courbes, sans identifiants de connexion. Conserve-les en lieu sûr. Aucune séance n’est envoyée à Garmin.

La carte Garmin affiche les données du jour disponibles pour le sommeil, la VFC nocturne et la Body Battery.

## Forme générale et récupération musculaire · v17

Dans **Stats**, la première carte affiche ta **forme générale sur 100** et les deux silhouettes. Touche la carte pour consulter chacun des 12 groupes musculaires. Une zone grise signifie qu’aucune série reconnue n’a été enregistrée pour ce muscle depuis sept jours. La forme générale peut être basse même si les pectoraux ont récupéré. Les deux estimations sont expérimentales. Elles ajustent les suggestions de la séance sans changer la rotation du programme. Elles ne valident pas une reprise.

### Avant la séance

Un seul choix suffit pour indiquer ton énergie générale, même pour une séance libre ou de cardio. La prédiction est enregistrée avant ta réponse et reste masquée dans le questionnaire. **Passer** laisse la réponse vide. Tu peux aussi ouvrir **Préciser par muscle** avant de choisir ton ressenti global. **Tout va bien** ne renseigne que les muscles proposés. **Ressenti de début de séance** permet de revoir ou de corriger les choix depuis la séance ou son historique. Enregistre les modifications d’une séance passée.

### Forme générale

- La note est disponible dès une séance récente (moins de 14 jours) ou une mesure du jour exploitable. Les séances existantes du profil sont prises en compte. Sans données suffisantes, la carte explique comment démarrer.
- La charge de chaque exercice est comptée une seule fois, même s’il fait travailler plusieurs muscles. Le cardio en minutes participe uniquement à la forme générale. La charge récente décroît de moitié en 24 h. Après 14 jours de recul, deux moyennes exponentielles (7 et 42 jours, jusqu’à 100 jours d’historique) suivent les écarts de charge. La monotonie de Foster sur 7 jours ne pèse qu’en cas de surcharge. Les jours sans séance enregistrée sont considérés comme du repos.
- Le sommeil (durée et qualité), la Body Battery et la VFC complètent la note. Pour limiter les doublons, seul le coût le plus élevé du jour est retenu. La dette de sommeil est estimée séparément sur les trois nuits précédentes si au moins deux durées sont disponibles. La référence de sommeil vaut 8 h par défaut puis suit la médiane personnelle bornée entre 7 et 9 h. La VFC exige 21 nuits sur 42, avec une médiane sur les 28 dernières disponibles. Les mesures manquantes ne déclenchent aucune pénalité. Les nuits se constituent au fil des synchronisations, avec un seul enregistrement par date.
- **Réglages → Fréquence cardiaque** affiche les références Garmin et permet de renseigner des valeurs de secours propres à ce profil. Elles servent uniquement au calcul du TRIMP avec la durée et la fréquence moyenne de l’activité associée. Sans ces références, une comparaison de fréquence moyenne est possible après trois activités similaires. La contribution cardiaque est limitée pour éviter de compter deux fois la séance. La fréquence au repos du jour et les dates antérieures sont importées automatiquement lorsque Garmin les fournit et sont utilisées pour détecter les écarts par rapport à la référence personnelle.
- Les paramètres initiaux sont des hypothèses. La base de 92 points peut perdre jusqu’à 32 points pour l’effort récent, 16 pour la surcharge, 5 pour la monotonie, 30 pour les mesures du jour et 14 pour les nuits antérieures. Le score final est borné entre 0 et 100.
- Le modèle confronte la prédiction de départ au ressenti et, si possible, aux performances. Il compare la force estimée sur la dernière série chargée de 1 à 15 répétitions à la médiane de 3 à 5 passages antérieurs comparables (même exercice, séance type, ordre, cible et nombre de séries). Le RIR est pris en compte lorsqu’il est précis. Sans RIR, la comparaison à effort déclaré semblable ou inconnu a moins d’influence. Ce repère reste approximatif.
- À partir de 12 observations exploitables (48 au maximum), les 70 % les plus anciennes servent à estimer une correction. Elle doit réduire l’erreur absolue sur les observations suivantes avant d’être réestimée sur l’ensemble et appliquée dans la limite de 12 points. Aucune prédiction n’est reconstituée pour les séances antérieures à la v17. Cet apprentissage est distinct pour chaque profil et ne garantit pas la performance future.

### Récupération musculaire

Pour le profil 1, sur la dernière série du développé couché barre, du squat libre profond, des tractions, du soulevé roumain et du développé incliné aux haltères, tu peux préciser les répétitions en réserve (RIR) avant de valider la série. Pour le profil 2, ce suivi concerne le développé assis machine, le rowing assis à la poulie, la presse à cuisses et le soulevé roumain haltères. Sélectionne Échec, 1 rep, 2 reps ou 3 et +. Laisser le champ vide n’équivaut pas à l’échec. La fréquence des demandes diminue avec le temps. **Réglages → Questions de récupération et RIR** permet de désactiver les demandes automatiques pour les prochaines séances.

### Personnalisation des questions musculaires

- **Apprentissage**. Questions sur les groupes de la séance pendant au moins 28 jours et 12 séances suivies.
- **Calibration**. Au plus deux groupes à la fois. La priorité dépend des changements de volume ou de charge, d’une reprise, d’une variation Garmin, des écarts de prédiction et des observations manquantes.
- **Autonomie**. Après au moins 84 jours, 28 séances et quatre comparaisons sur chacun d’au moins six groupes, au plus une question ciblée. Sans sollicitation récente, un contrôle revient à la prochaine séance éligible après un intervalle aléatoire de 14 à 21 jours.

L’application conserve une prédiction antérieure au questionnaire. Chaque jour avec prédiction et réponse donne une comparaison par groupe. Les 12 dernières sur 120 jours servent à ajuster le modèle. Après trois comparaisons, des estimations trop optimistes ralentissent la récupération modélisée du groupe et inversement. La confiance dépend du nombre de comparaisons et de l’écart moyen en catégories. Ce niveau décrit la concordance avec le ressenti.

### Lecture du calcul

Les coefficients sont des hypothèses de départ. Une série directe vaut 10 points de fatigue avant pondération. Une série indirecte compte pour 0,25 à 0,75 série selon le mouvement. Une série sans répétition ni durée est ignorée. La charge multipliée par les répétitions est comparée aux trois à cinq dernières séances comparables si disponibles, avec une correction plafonnée à 10 %. La charge relative au maximum estimé et le volume habituel modulent aussi le calcul. Le RIR de la dernière série pondère l’exercice (échec × 1,45, 1 rep × 1,10, 2 reps × 1, 3 et plus × 0,58). Sans RIR, le modèle utilise l’effort déclaré ou un facteur neutre.

Les contributions des sept derniers jours s’additionnent avec une décroissance exponentielle. Le temps de réduction de moitié commence à 24 h et peut varier de 18 à 32 h selon le ressenti. La fin de séance sert de repère, sinon la fin de l’activité associée puis midi pour les anciennes séances sans horaire. L’indice local est égal à 100 moins la fatigue restante, borné de 0 à 100.

Les données Garmin du jour ne retirent plus de points aux différents muscles. Les réponses, prédictions, références cardiaques et nuits (43 dates maximum) sont locales au profil et incluses dans sa sauvegarde JSON. Aucune réponse n’est transmise à Garmin.

## Corps

Touche une mesure ou une partie de la silhouette. La courbe montre les mesures individuelles des 90 jours se terminant à la dernière date enregistrée. Les choix 7 jours, 30 jours et Tout restent disponibles. Touche un point ou sélectionne une date en haut pour voir toutes les valeurs de cette journée sans raccourcir la courbe. Touche **Moyenne 7 j** pour revenir au bilan. L’historique des sept derniers jours apparaît sous la courbe. **Voir plus** déplie les mesures plus anciennes, qui restent modifiables. Les courbes de muscle ne mélangent pas les kg et les pourcentages.

Dans **Nouvelle mesure**, renseigne les valeurs disponibles. **Par zone** affiche les bras, les jambes et le torse en kg. Choisis **Muscle** ou **Masse grasse**, puis touche une zone pour afficher sa courbe. Tu peux aussi saisir le muscle par zone à la main. La droite du sujet se trouve à gauche à l’écran. Compléter une date existante préserve les champs non renseignés. Les mesures restent sur l’appareil. La silhouette sert à sélectionner une zone et ne réalise aucune mesure.

### Pesées automatiques Withings

Dans **Réglages → Withings → Connecter**, ouvre le relais privé avec ton compte ChatGPT. Pour la première configuration du propriétaire uniquement, crée une application sur le portail développeur Withings en recopiant l’adresse de retour affichée. Saisis les deux clés uniquement sur le relais, choisis ton profil chez Withings, autorise la lecture des mesures et touche **Activer dans Stats Stats**. Confirme sur ton navigateur habituel.

Une fois la liaison activée, l’ouverture ou le retour au premier plan déclenche un passage par le relais à partir de 4 h, heure de Paris. Les séances et formulaires ouverts suspendent la récupération. Tant que la pesée du matin manque, une nouvelle vérification est possible au retour dans l’application après 15 minutes. **Réglages → Withings → Actualiser** lance une vérification immédiate. En cas de déconnexion du relais, reconnecte-toi au même compte. Une application fermée attend la réouverture.

Les 90 derniers jours sont relus. La première pesée entre 4 h et midi est prioritaire, sinon la première du jour est retenue. Les pesées saisies à la main avec un poids différent restent prioritaires. Une journée supprimée pendant la synchronisation reste exclue des futurs imports automatiques sur cet appareil. La synchronisation ajoute les mesures segmentaires disponibles aux pesées déjà présentes, sans écraser les valeurs saisies. En l’absence de mesure par zone, sélectionne une autre date.

Les identifiants de l’application Withings et les jetons d’autorisation sont chiffrés sur le relais privé. Le relais transmet les mesures chiffrées au navigateur sans les enregistrer. L’autorisation et les réglages de connexion sont exclus de la sauvegarde. Dans **Réglages → Withings → Gérer**, suspends la synchronisation ou gère la connexion du relais. Pour révoquer l’autorisation côté Withings, retire l’application de ton compte Withings.

### Import CSV manuel

Dans **Réglages → Withings → Importer un CSV**, sélectionne le CSV décompressé de tes pesées (souvent `weight.csv`, 5 Mo maximum). Le fichier est lu localement. Un aperçu précède la validation. Le format attendu comporte une date et un poids avec unité (kg ou lb). La dernière pesée de chaque jour est retenue. Un poids déjà renseigné et différent entraîne le rejet de cette journée, les autres valeurs existantes sont conservées.

Les colonnes reconnues alimentent les courbes de poids, de masse grasse, musculaire, osseuse et hydrique. La masse grasse en kg est convertie en pourcentage du poids de la même pesée. Le CSV ne renseigne pas les zones. Cet import fonctionne sans connexion au compte Withings.

## Nutrition

L’onglet propose des collations, repas, cinq menus pour chaque type de journée et des plats communs. Chaque fiche permet de mémoriser les portions pour son propre profil et de recalculer les valeurs estimées et les totaux des menus. Aucun suivi quotidien de la consommation. Le filtre des collations à 5 g de lipides maximum reste disponible. Voir les nouveautés v18.3 ci-dessus.

## Données et mises à jour

En mode local, les séances et les mesures enregistrées sont locales au navigateur et à l’adresse de l’application, sous la clé existante `statsstats.db.v1`. La connexion à Withings est facultative. Les anciens programmes intégrés sont archivés une seule fois, les modèles personnalisés restent actifs. L’historique, les mesures et les éventuelles anciennes entrées du journal sont inclus dans la sauvegarde JSON. Pour un transfert, exporte depuis les réglages sur l’ancien appareil et importe sur le nouveau. Une importation remplace les données locales après confirmation.

Ouvre la page en ligne pour initialiser le mode hors connexion. Les réglages permettent de vérifier les mises à jour. Termine toute saisie avant de les appliquer. Pour publier une nouvelle version, change la constante CACHE dans sw.js. Les icônes de raccourcis déjà installés peuvent rester en cache sur le téléphone.

## Développement

Le CSS, le JavaScript et la police Barlow Condensed (SIL OFL, licence intégrée) sont embarqués dans index.html. Le service worker requiert HTTPS ou localhost.

```sh
node --test tests/*.cjs
```

