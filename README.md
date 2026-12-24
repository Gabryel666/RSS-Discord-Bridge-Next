<div align="center">

# ◔ RSS Discord Bridge Next

### Your sources. Your channels. Your rules.

*Votre veille, votre bureau. La collecte tourne sur GitHub, même PC éteint.*

[![Windows Desktop](https://img.shields.io/badge/WINDOWS_DESKTOP-41634f?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/desktop.yml)

[![Aperçu web](https://img.shields.io/badge/APER%C3%87U_WEB-24352b?style=flat-square&logo=rss)](https://gabryel666.github.io/RSS-Discord-Bridge-Next/)

[![Licence MIT](https://img.shields.io/badge/Licence-MIT-d4ae73)](LICENSE) [![GitHub Actions](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml/badge.svg)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml) ![Version](https://img.shields.io/badge/Version-0.4.0--alpha.3-41634f)

[**Consulter l’aperçu web**](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) · [Documentation et code](https://github.com/Gabryel666/RSS-Discord-Bridge-Next) · [English ↓](#english)

</div>

---

> [!NOTE]
> **Version alpha.** La collecte RSS/Atom, le journal, les miniatures et les réglages sont disponibles. La gestion des secrets GitHub et le test Discord sont implémentés. L’envoi automatique des articles est désactivé par défaut ; démarrez-le dans Paramètres → Général.

## Votre veille, simplement

| **Sources** | **Publications** | **Paramètres** |
|:---|:---|:---|
| Ajoutez vos flux RSS, Atom, vidéos et releases. Choisissez leurs collections et salons Discord directement depuis Actions. | Consultez les articles réellement collectés, leurs images, leurs liens et leurs destinations et états de diffusion. | Configurez les collections, leurs modèles Discord et les webhooks protégés par GitHub Secrets. |

- Sources actives, date du dernier article et diagnostic de collecte.
- Habillage Discord par collection : couleur, présentation compacte ou enrichie, source, miniature et date.
- Mode simple et mode avancé pour les filtres par destination.
- Application Windows portable Tauri ; aperçu web disponible séparément.
- Aucune IA, aucun serveur à maintenir pour la collecte.

## Windows Desktop (alpha)

1. Ouvrez [Windows Desktop sur GitHub Actions](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/desktop.yml), choisissez la dernière compilation réussie et téléchargez l’artefact **RSS-Discord-Bridge-Next-Windows-x64**. Une session GitHub est nécessaire pour télécharger un artefact Actions.
2. Décompressez l’archive et lancez `rss-discord-bridge-next.exe`. Windows 10/11 et WebView2 sont requis. L’alpha n'est pas signée ; vérifiez l'origine du fichier avant de l'exécuter.
3. Dans Paramètres, connectez le dépôt (public ou privé) et fournissez une fois un jeton fine-grained limité à ce dépôt : Contents, Actions, Secrets en lecture/écriture. Le gestionnaire d’identifiants Windows conserve le jeton ; aucun fichier de configuration ni stockage navigateur ne reçoit le jeton. L'application n'utilise pas Windows Hello.
4. Après connexion, chaque modification de configuration est enregistrée automatiquement. Un échec est signalé et peut être relancé. En cas de conflit, exportez vos réglages puis reconnectez-vous pour récupérer la dernière configuration.
5. Fermez l'application : GitHub Actions continue de collecter avec les derniers réglages synchronisés. Pour envoyer les nouveaux articles vers Discord, choisissez vos salons dans les flux et cliquez sur Démarrer les envois dans Paramètres → Général.

La compilation Windows est automatisée ; la première distribution et la validation sur un PC Windows restent les étapes de cette alpha. Les mises à jour se téléchargent depuis GitHub, pas encore directement depuis l’application.

## Diffuser automatiquement les articles

1. Connectez et testez chaque salon dans **Paramètres → Salons Discord**.
2. Cochez les salons souhaités dans les réglages de chaque flux. Dans **Paramètres → Général**, cliquez sur **Démarrer les envois**. Vous pourrez ensuite les mettre en pause avec le même bouton. La collecte continue même en pause.
3. Les nouvelles découvertes sont inscrites dans une file persistante GitHub (branche runtime, fichier delivery.json). Le premier relevé d'un flux et les publications datées d'avant l'activation n'envoient rien. La reprise après une pause commence à la nouvelle date d'activation, sans rattrapage.
4. Le collecteur choisit les salons selon les filtres et la collection, puis envoie au plus dix messages par salon et par exécution. Le même lien canonique dans le même salon n'est envoyé qu'une fois, même si plusieurs sources ou règles le détectent. Chaque salon utilise uniquement son propre secret GitHub.
5. Le journal de publications montre l'état de chaque article : en attente, publié, nouvel essai, échec ou à vérifier. Les refus temporaires explicites sont repris ; en cas de réponse ambiguë ou de coupure pendant l'envoi, l'article est marqué à vérifier au lieu d'être renvoyé automatiquement. Les webhooks Discord ne garantissent pas une livraison exactement une fois en cas de coupure : vérifiez le salon avant toute reprise manuelle.

Le journal est public si le dépôt l'est ; il ne contient ni jeton ni URL de webhook. GitHub Actions planifie la collecte toutes les 30 minutes entre 8 h et 22 h, puis une fois par heure la nuit (heure de Paris), sans garantie d'heure exacte. Les tâches de collecte et de diffusion utilisent le runner léger ubuntu-slim ; les tests complets sont exécutés séparément lors des changements de code. Pour un dépôt privé, surveillez le budget Actions dans vos paramètres GitHub. La diffusion nécessite que les secrets soient disponibles et que les exécutions soient autorisées.

## Suivre les versions de ce dépôt

Ajoutez `https://github.com/<propriétaire>/<dépôt>/releases.atom` comme flux pour le dépôt qui héberge votre collecteur. GitHub Actions utilise son accès interne pour lire ses propres versions, même en dépôt privé. Les autres flux restent publics et ne reçoivent jamais ce jeton. Lorsqu’une version GitHub est publiée, le collecteur la détecte ; il transmet le nom de la version et le lien, sans recopier les notes potentiellement privées. Un premier relevé établit l’historique ; les versions suivantes sont envoyées aux salons sélectionnés, si les envois sont actifs.

## Aperçu web et configuration initiale

1. [Ouvrez l’application](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) pour explorer le tableau de bord public.
2. Pour votre propre instance, créez un fork public du dépôt, activez Actions puis GitHub Pages depuis la branche `main`, dossier `/docs`.
3. Dans **Paramètres → Général**, connectez votre instance avec un jeton GitHub fine-grained limité au dépôt. Autorisations : Contents (lecture/écriture), Secrets (lecture/écriture), Actions (lecture/écriture pour le test).
4. Dans **Paramètres → Salons Discord**, ajoutez une destination, enregistrez la configuration, puis collez le webhook. Il est chiffré localement avec LibSodium avant son transfert vers GitHub Secrets.
5. Le bouton **Tester** lance un unique message Discord via GitHub Actions. Vérifiez le résultat dans Actions. Ce test ne publie pas d’article. Activez la diffusion dans Paramètres → Général après avoir vérifié le salon.
6. Dans **Flux RSS → Modifier**, choisissez la collection du flux et cochez un ou plusieurs salons Discord. Enregistrez sur GitHub.

> [!IMPORTANT]
> Les sources, noms, réglages et journaux d'un dépôt public sont publics. N'y inscrivez jamais de flux privés, d'identifiants ou de webhooks. Les URL de webhooks sont conservées uniquement dans GitHub Secrets ; le jeton d'administration reste en mémoire pendant la session. Une suppression de destination ne supprime pas automatiquement son secret : révoquez-le dans Discord et supprimez-le dans GitHub Secrets si nécessaire.

## Comment ça fonctionne

```mermaid
flowchart LR
    A["RSS / Atom / YouTube"] --> B["GitHub Actions"]
    B --> C["Journal runtime"]
    C --> D["Desktop Tauri / aperçu web"]
    D --> E["Configuration main"]
    E --> B
    B --> H["File persistante"]
    H --> I["Discord (si activé)"]
    D --> F["GitHub Secrets"]
    F --> G["Test Discord"]
```

L’application Tauri utilise directement l’API GitHub, avec des opérations réseau limitées au dépôt et aux routes requises. L’aperçu web reste facultatif. Le moteur Node.js 24 vérifie les sources arrivées à échéance selon les passages du planificateur toutes les 30 minutes le jour et toutes les heures la nuit. GitHub Pages affiche le journal public de la branche `runtime`. L'application utilise une bibliothèque LibSodium intégrée localement : aucun script CDN pour le chiffrement.

## Développement

Pour compiler Desktop sur Windows avec Rust, Node.js et les prérequis Tauri installés : `npx --yes @tauri-apps/cli@2 build --no-bundle`.

```sh
npm ci --ignore-scripts
npm test
npm run preview
npm run collect -- config/live.json runtime/status.local.json --force
npm run migrate -- path/to/legacy/feeds.json config.local.json
```

La migration depuis [RSS Discord Bridge](https://github.com/Gabryel666/RSS-Discord-Bridge) ne récupère aucun secret et ne déclenche aucun envoi Discord.

| État | Périmètre |
|:---:|:---|
| ✅ | Collecte RSS/Atom, journal, filtres, migration, tableau de bord |
| ✅ | Images, dernier article, collections et design, affectations directes |
| ✅ | Chiffrement LibSodium, API Secrets, workflow de test Discord |
| ⏳ | Tests authentifiés sur une véritable destination Discord |
| ✅ | File de diffusion persistante, publication automatique sur opt-in, reprise contrôlée |
| ⏳ | Import OPML, traduction anglaise complète, découverte des flux, assistant d'installation |

## English

RSS Discord Bridge Next is an open-source GitHub-only RSS-to-Discord manager with an editorial dashboard, collections, per-feed destinations, filters and encrypted webhook secret provisioning. [Open the dashboard](https://gabryel666.github.io/RSS-Discord-Bridge-Next/).

**Alpha:** live feed collection and a public preview journal are available. Discord webhook test messages can be explicitly triggered after configuring secrets; automatic feed delivery is available but opt-in and disabled by default. Do not commit credentials or private RSS links. Set up your own public fork with Pages on main/docs, enable Actions and connect a repository-scoped GitHub token. The code is MIT licensed.

---

<div align="center">

**RSS Discord Bridge Next** · Open source · [GitHub](https://github.com/Gabryel666/RSS-Discord-Bridge-Next)

</div>
