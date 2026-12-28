# Cloud privé de Stats Stats

Le déploiement utilise deux comptes individuels réservés sur un projet Supabase dédié. Les prénoms et les adresses sont enregistrés dans le schéma privé. Le projet web contient uniquement la référence du projet et sa clé publiable. Le propriétaire du projet dispose d’un accès administrateur. Le stockage ne comporte pas de chiffrement de bout en bout.

## Contrôles d’accès

Le [schéma](v18.sql) réserve deux emplacements correspondant aux journaux locaux existants. Un déclencheur contrôle la création administrative des comptes réservés. La configuration des utilisateurs et les secrets d’activation restent en dehors du dépôt. Les inscriptions supplémentaires sont refusées. Le relais privé permet à chaque membre de remplacer son accès initial par un mot de passe personnel. Cette opération ne réinitialise pas un mot de passe déjà choisi.

La fonction publique utilise les droits de l’appelant et délègue à une fonction du schéma privé. Celle-ci vérifie l’identité de session et le profil, refuse les écritures concurrentes et limite la consultation du partenaire aux données partagées. Le [test transactionnel](check.sql) exige deux comptes vierges. Il contrôle les droits anonymes, le refus d’un tiers, l’écriture croisée, les versions concurrentes et le retrait du partage.

## Limites

Une connexion au cloud autorise un seul programme par compte. Le journal complet de ce programme est conservé dans la base privée. Depuis Studio, le résumé contient uniquement le nom et la photo, cinq séances avec exercices et séries, les moyennes globales disponibles sur sept jours, trois écarts de moyennes sur deux quinzaines et le nombre d’activités importées sur sept jours, sans détail des pesées, relevés Garmin individuels, mesures régionales, commentaires, réglages ou scores de récupération. Le tableau measures reste vide pour les anciens clients. La v2.0 filtre aussi les anciens résumés à la lecture. Mettre à jour les deux appareils puis synchroniser les deux journaux pour remplacer les anciens aperçus stockés. Une ancienne version peut encore réécrire un ancien résumé. En cas de partage actif, le premier échange quotidien sans conflit peut republier un bilan actualisé avec le même journal privé et une nouvelle révision. Si le propriétaire reste hors ligne, l’observateur voit la date du dernier bilan. La photo est un JPEG de 256 pixels inclus dans le journal et le résumé. La copie du partenaire est consultée en ligne et gardée en mémoire le temps de l’affichage. Une révocation s’applique aux lectures suivantes. Elle ne retire pas ce que l'autre personne a déjà pu consulter ou copier.

Les appareils doivent être personnels et verrouillés. La déconnexion ne supprime pas les copies locales. Les jetons de session sont stockés sur l’origine web de l’application. Réserver cette origine à des applications de confiance. Les connexions Garmin et Withings se configurent sur chaque appareil et restent indépendantes du compte Supabase.

Les copies ne sont pas fusionnées automatiquement. Une modification concurrente demande de choisir la copie à conserver. En cas de longue interruption du cloud, continuer sur un même téléphone par personne, conserver une sauvegarde JSON et relancer la synchronisation après réactivation du projet. Les photos et données de santé font partie des sauvegardes. Les conserver dans un espace privé.
