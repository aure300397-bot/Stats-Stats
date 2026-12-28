# Activer le cloud privé de Stats Stats

La configuration publique est vide par défaut. Les deux journaux et la photo fonctionnent alors en local. L’activation nécessite un projet Supabase dédié. Le propriétaire du projet dispose d’un accès administrateur aux données. Le stockage ne comporte pas de chiffrement de bout en bout.

1. Créer un projet gratuit dans la région Paris si elle est disponible. Dans Authentication, désactiver les inscriptions publiques et les connexions anonymes. Conserver la connexion par adresse et mot de passe.
2. Dans Authentication → Users, créer les deux utilisateurs avec leur accord et une adresse distincte par personne. Chacun doit disposer de son propre mot de passe privé. Relever les deux UID. Garder les adresses, les UID et les secrets hors du dépôt.
3. Dans SQL Editor, exécuter [v18.sql](v18.sql). La table privée est vide. Dans un nouvel éditeur privé, remplacer les deux valeurs ci-dessous par les UID correspondants et exécuter une seule fois.

```sql
insert into stats_private.journals (owner_id, slot) values
  ('UID_DU_COMPTE_PRISE_DE_MASSE'::uuid, 'mass'),
  ('UID_DU_COMPTE_RECOMPOSITION'::uuid, 'recomp');
```

4. Sur les comptes vierges, exécuter [check.sql](check.sql) dans SQL Editor. Les opérations du test sont annulées par ROLLBACK. Vérifier l’absence d’erreur avant toute mise en service. Ce test contrôle les droits anonymes, le refus d’un tiers, l’écriture croisée, les versions concurrentes et le retrait du partage.
5. Pour le déploiement, renseigner dans la constante CLOUD de index.html le champ ref avec la référence du projet et key avec la **clé publiable** commençant par sb_publishable_. Aucun secret, mot de passe ou accès administrateur dans le code. Incrémenter le cache de sw.js et relancer les tests Node.
6. Sur chaque téléphone, exporter son journal, sélectionner son profil et se connecter dans Réglages → Compte et synchronisation. Vérifier le nombre de séances et de mesures avant de confirmer. Vérifier ensuite que les accès sont fermés par défaut et tester la consultation puis son retrait.

## Limites

Une connexion au cloud autorise un seul programme par compte. Le journal complet de ce programme est conservé dans la base privée. Le résumé destiné au partenaire exclut les connexions, les notes, les réponses aux questionnaires et les courbes cardiaques détaillées. La photo est un JPEG de 256 pixels inclus dans le journal et le résumé. La copie du partenaire est consultée en ligne et gardée en mémoire le temps de l’affichage. Une révocation s’applique aux lectures suivantes. Elle ne retire pas ce que l'autre personne a déjà pu consulter ou copier.

Les appareils doivent être personnels et verrouillés. La déconnexion ne supprime pas les copies locales. Les jetons de session sont stockés sur l’origine web de l’application. Réserver cette origine à des applications de confiance. Les connexions Garmin et Withings se configurent sur chaque appareil et restent indépendantes du compte Supabase.

Les copies ne sont pas fusionnées automatiquement. Une modification concurrente demande de choisir la copie à conserver. En cas de longue interruption du cloud, continuer sur un même téléphone par personne, conserver une sauvegarde JSON et relancer la synchronisation après réactivation du projet. Les photos et données de santé font partie des sauvegardes. Les conserver dans un espace privé.
