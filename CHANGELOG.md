## 0.6.6 — Fréquences de collecte respectées

- Les changements de configuration n’interrogent plus tous les flux et les releases et changements du code ne déclenchent plus de collecte supplémentaire.
- Une collecte manuelle doit explicitement demander le forçage ; depuis le diagnostic, elle vise uniquement le flux sélectionné.
- Affichage de la prochaine échéance et des fréquences en heures ou jours. Actualiser le journal ne déclenche pas une collecte.

## 0.6.5 — Filtres éditoriaux et interface clarifiée

- Filtres par catégorie RSS propres à chaque flux, sélection des catégories détectées et saisie libre.
- Articles exclus ou bloqués en niveaux de gris, motif calculé selon les réglages actuels, sans effacer l’historique.
- Séparation de la décision éditoriale et du statut Discord, filtres indépendants et diagnostic repliable.
- Réglages des flux et des collections en onglets ; aperçu Discord regroupé dans l’onglet Présentation.
- Les exclusions du flux bloquent aussi les envois manuels ; les filtres de destination restent contournables par un envoi explicitement forcé.

## 0.6.4 — Journal synchronisé, images Windows et contrôle éditorial

- Synchronisation des publications à l’ouverture, au retour dans l’application et toutes les minutes lorsqu’elle est visible.
- Statut des envois Discord par article, filtres de publication et possibilité de bloquer ou réautoriser un article individuellement.
- Exclusion des articles selon une partie de leur adresse, propre à chaque source, sans les supprimer du journal.
- Chargement natif sécurisé des images sur Windows lorsque l’affichage direct échoue ; cache local en mémoire.
- Respect des exclusions dans les envois automatiques et manuels, sans renvoyer les articles déjà collectés.

## 0.6.3 — Flux intelligents et illustrations améliorées

- Conversion automatique des dépôts GitHub et GitLab en flux de releases, et des chaînes YouTube en flux de vidéos.
- Récupération des images de tous les articles déjà collectés, par flux ou globalement, sans aucun renvoi sur Discord.
- Recherche des illustrations originales lorsque le flux ne fournit qu’une petite vignette ; disposition adaptative pour les images carrées ou verticales.
- Liens d’article sur les illustrations dans l’application et option de lien de lecture sous le média dans Discord.
- Dates au format JJ/MM/AAAA ; indication claire des collections sans flux.
- Tests réels sur le Grog, Korben, YouTube, GitHub et GitLab.

## 0.6.2 — Titre cliquable des cartes Discord V2

- L’option « Titre cliquable vers l’article » ouvre directement l’article, avec ou sans bouton de lecture.
- Aperçu fidèle du lien dans l’éditeur de collection.

## 0.6.1 — Envois fiables et illustrations

- File d’attente GitHub conservée : une nouvelle action ne remplace plus un envoi manuel en attente.
- Suivi des envois et vérifications dans les publications, avec accès à l’action GitHub.
- Budget dédié aux nouveaux articles, récupération au moment de publier, utilisation du journal à jour.
- Transmission de l’illustration en pièce jointe si disponible (3 Mio maximum), avec retour au lien distant en cas de refus explicite.
- Champs personnalisés facultatifs avec choix de données et aperçu des tailles de titre.

## 0.6.0 — Collections et cartes Discord modernes

- Les collections regroupent la fréquence de collecte, les salons Discord, les filtres et la présentation. Leurs flux héritent des règles ; les configurations individuelles identiques sont consolidées sans modifier les envois. Les flux sans collection conservent leurs réglages.
- Fréquences de 12 h ou 24 h disponibles par collection. La cadence globale du workflow reste inchangée pour la phase de tests.
- Nouvelle présentation **Carte moderne (Components V2)** : une seule carte avec image en tête, texte, miniature, séparateurs, couleurs, champs et bouton de lecture. L’embed classique reste disponible et reçoit également de nouveaux réglages.
- Personnalisation : identité du webhook, titre, en-tête, pied, date, icônes, miniature complémentaire, variables, champs personnalisés, bouton, notifications et aperçu.
- Bouton **Vérifier l’image** sur les articles existants : vérification réelle du fichier public, puis recherche d'une autre illustration si nécessaire. Sans publication Discord. Le résultat est enregistré dans le journal.
- Répartition plus équitable du budget de recherches entre les flux. La disponibilité d'une image depuis GitHub n'est pas une garantie de son affichage côté Discord.

Les réglages et les secrets sont conservés. Les modèles existants restent en embed classique jusqu'à votre choix de les convertir.
