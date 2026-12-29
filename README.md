<div align="center">

<img src="src-tauri/icons/icon.png" alt="RSS Discord Bridge Next" width="104">

# RSS Discord Bridge Next

**Your sources. Your channels. Your rules.**

*Une veille éditoriale automatisée vers Discord, pilotée depuis Windows et exécutée sur GitHub.*

[![Télécharger pour Windows](https://img.shields.io/badge/T%C3%A9l%C3%A9charger-Windows%20x64-41634f?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases/latest)
[![Aperçu web](https://img.shields.io/badge/Aper%C3%A7u-Web-5865F2?style=for-the-badge&logo=rss&logoColor=white)](https://gabryel666.github.io/RSS-Discord-Bridge-Next/)

[![Dernière release](https://img.shields.io/github/v/release/Gabryel666/RSS-Discord-Bridge-Next?label=Release&color=41634f)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases)
[![Tests](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml/badge.svg)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml)
[![Licence MIT](https://img.shields.io/badge/License-MIT-d4ae73)](LICENSE)
[![No AI](https://img.shields.io/badge/AI-None-475569)](#français)

[Français](#français) · [English](#english) · [Historique / Changelog](CHANGELOG.md) · [Signaler un problème / Issues](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/issues)

</div>

---

## Français

### Une veille qui continue même quand votre PC est éteint

RSS Discord Bridge Next transforme vos flux d'actualités en publications Discord. Suivez des blogs, des sites spécialisés, des chaînes YouTube ou des versions de logiciels ; regroupez vos sources par thème et définissez **ce qui doit être publié, dans quel salon, à quelle fréquence et sous quelle présentation**.

L'application Windows sert à piloter la veille. GitHub Actions collecte et diffuse les articles de manière autonome. Pas de bot à héberger, pas de serveur permanent chez vous, pas de modèle d'intelligence artificielle ni de service de résumé.

**Compatible avec les dépôts GitHub publics et privés.** L'aperçu web est facultatif ; l'application Windows est le mode d'administration recommandé.

### Application Windows en images

<div align="center">

<a href=".github/readme/desktop-publications.webp"><img src=".github/readme/desktop-publications.webp" alt="Journal des publications avec images, états de diffusion et articles exclus / Publication journal with images, delivery statuses and excluded articles" width="1000"></a>

*Le journal des publications — Publication journal*

</div>

<table>
<tr>
<td align="center" valign="top">
<a href=".github/readme/desktop-overview.webp"><img src=".github/readme/desktop-overview.webp" alt="Vue d'ensemble / Overview" width="450"></a>
<br><strong>Vue d'ensemble</strong><br><em>Overview</em>
</td>
<td align="center" valign="top">
<a href=".github/readme/desktop-feeds.webp"><img src=".github/readme/desktop-feeds.webp" alt="Gestion des flux / Feed management" width="450"></a>
<br><strong>Gestion des flux</strong><br><em>Feed management</em>
</td>
</tr>
<tr>
<td align="center" valign="top">
<a href=".github/readme/desktop-collections.webp"><img src=".github/readme/desktop-collections.webp" alt="Collections et fréquences / Collections and schedules" width="450"></a>
<br><strong>Collections et fréquences</strong><br><em>Collections and schedules</em>
</td>
<td align="center" valign="top">
<a href=".github/readme/desktop-settings.webp"><img src=".github/readme/desktop-settings.webp" alt="Paramètres et mises à jour / Settings and updates" width="450"></a>
<br><strong>Paramètres et mises à jour</strong><br><em>Settings and updates</em>
</td>
</tr>
</table>

<details>
<summary><strong>Autres écrans : salons Discord et configuration des flux / More screenshots: Discord channels and feed settings</strong></summary>

<div align="center">

<a href=".github/readme/desktop-channels.webp"><img src=".github/readme/desktop-channels.webp" alt="Salons Discord et tests de connexion / Discord channels and connection tests" width="900"></a>

*Gestion des salons Discord — Discord channel management*

</div>

<table>
<tr>
<td align="center" valign="top">
<a href=".github/readme/desktop-source-editor.webp"><img src=".github/readme/desktop-source-editor.webp" alt="Source et illustration / Source and image settings" width="300"></a>
<br><strong>Source et illustration</strong><br><em>Source and image settings</em>
</td>
<td align="center" valign="top">
<a href=".github/readme/desktop-source-filters.webp"><img src=".github/readme/desktop-source-filters.webp" alt="Filtres éditoriaux / Editorial filters" width="300"></a>
<br><strong>Filtres éditoriaux</strong><br><em>Editorial filters</em>
</td>
<td align="center" valign="top">
<a href=".github/readme/desktop-source-routing.webp"><img src=".github/readme/desktop-source-routing.webp" alt="Diffusion héritée de la collection / Inherited collection delivery" width="300"></a>
<br><strong>Diffusion héritée de la collection</strong><br><em>Inherited collection delivery</em>
</td>
</tr>
</table>

</details>

*Captures de l'application Windows v0.6.6, dans un exemple réel d'utilisation. Cliquez sur une image pour l'afficher en grand. / Screenshots of Windows v0.6.6 in a real-world setup. Click any image to enlarge it.*

### Ce que vous pouvez faire

| Espace | Fonction |
| :--- | :--- |
| **Vue d'ensemble** | Contrôler les sources actives, les articles collectés et les erreurs. |
| **Flux RSS** | Ajouter, modifier, suspendre, filtrer et diagnostiquer les sources ; consulter la date du dernier article et la prochaine échéance. |
| **Publications** | Explorer le journal (cartes ou liste), retrouver les illustrations, consulter l'état des envois et bloquer ou renvoyer un article. |
| **Paramètres** | Gérer les collections, les salons Discord, les modèles de publication, le jeton GitHub, les mises à jour et l'activation des envois. |

#### Sources prises en charge

| Source | Adresse à renseigner |
| :--- | :--- |
| RSS / Atom | URL publique du flux XML |
| YouTube | URL d'une chaîne, d'un handle ou d'une vidéo ; l'application identifie le flux de la chaîne. |
| Playlist YouTube | URL du flux explicite : `https://www.youtube.com/feeds/videos.xml?playlist_id=ID` |
| GitHub | URL du dépôt ou flux `https://github.com/OWNER/REPO/releases.atom` |
| GitLab | URL d'un projet GitLab.com ou flux `/-/releases.atom` |

La détection YouTube dépend de l'accès aux métadonnées publiques de YouTube. Les adresses GitHub et GitLab sont converties en flux de versions. Les versions du dépôt qui héberge votre collecteur peuvent être lues via l'accès interne de GitHub Actions, même si ce dépôt est privé ; les notes de version potentiellement privées ne sont pas recopiées. Les autres sources doivent être accessibles publiquement et ne reçoivent jamais ce jeton.

### Comment ça fonctionne

```mermaid
flowchart LR
    A["RSS · Atom · YouTube · Releases"] --> B["GitHub Actions"]
    B --> C["Journal + file persistante"]
    C --> D["Discord"]
    E["Application Windows"] --> F["Configuration GitHub"]
    F --> B
    C --> E
    G["GitHub Secrets"] --> D
    C -. "lecture du journal public" .-> H["Aperçu web (facultatif)"]
```

- **Branche `main`** : code et configuration `config/live.json`.
- **Branche `runtime`** : journal `status.json` et file d'envoi `delivery.json`, mis à jour par les workflows.
- **GitHub Secrets** : webhooks Discord, distincts des fichiers de configuration.
- **Windows** : interface portable Tauri, connexion GitHub et gestion de la veille. Vous pouvez la fermer une fois les modifications synchronisées.

### Démarrage rapide

**1. Préparez votre propre dépôt GitHub.**

| Votre besoin | Choix conseillé |
| :--- | :--- |
| Partager le code et une veille publique | Fork public ou nouveau dépôt public ; Pages facultatif. |
| Garder vos réglages et votre journal confidentiels | Copie indépendante dans un nouveau dépôt privé ; utilisez le Desktop, sans Pages. |

Un fork GitHub d'un dépôt public reste public : pour une instance privée, utilisez une [copie indépendante](https://docs.github.com/en/repositories/creating-and-managing-repositories/duplicating-a-repository). Choisissez la visibilité **avant** d'y placer votre configuration. La possibilité d'utiliser Pages dépend du forfait ; une page web n'est pas nécessaire au fonctionnement du bridge.

> [!IMPORTANT]
> Le dépôt officiel est actuellement aussi un dépôt de développement. Avant d'activer Actions sur votre copie, vérifiez `config/live.json`, retirez les sources, collections et salons qui ne vous appartiennent pas, et laissez `settings.publishEnabled` à `false`. Le modèle [config/example.json](config/example.json) illustre la structure. N'importez pas l'historique `runtime` d'une autre instance. Les webhooks doivent être configurés pour votre propre dépôt. Une distribution publique vierge de tout paramétrage personnel sera préparée séparément.

Activez ensuite GitHub Actions sur le dépôt, y compris les workflows planifiés (désactivés par défaut sur les forks). Gardez la configuration sur `main` et autorisez les workflows à écrire leur journal dans `runtime`.

**2. Téléchargez le Desktop.**  
Depuis les [releases officielles](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases/latest), récupérez `RSS-Discord-Bridge-Next-Windows-x64.exe` et `SHA256SUMS.txt`. Windows 10/11 x64 et WebView2 sont requis. Placez l'exécutable dans un dossier accessible en écriture et lancez-le. L'application n'est pas signée ; vérifiez la provenance et la somme de contrôle avant exécution.

**3. Connectez GitHub.**  
Dans **Paramètres → Général → Connexion GitHub**, indiquez votre dépôt (`propriétaire/nom`) et créez un [jeton fine-grained](https://github.com/settings/personal-access-tokens/new), limité à ce dépôt, avec les autorisations suivantes :

| Permission du dépôt | Niveau | Utilité |
| :--- | :--- | :--- |
| Contents | Lecture et écriture | Lire la configuration et le journal ; enregistrer vos réglages. |
| Actions | Lecture et écriture | Suivre les workflows et déclencher les tests ou opérations manuelles. |
| Secrets | Lecture et écriture | Créer et gérer les secrets des salons Discord. |

Le jeton est conservé dans le gestionnaire d'identifiants Windows et la connexion est restaurée au démarrage si le jeton reste valide. Les modifications Desktop sont synchronisées automatiquement ; vérifiez que l'état indique **GitHub connecté** avant de fermer l'application.

**4. Préparez un salon Discord.**  
Créez un webhook dans les paramètres d'intégrations de votre salon Discord. Dans **Paramètres → Salons Discord**, ajoutez le salon, enregistrez-le puis connectez son webhook. Envoyez un message de test : il ne publie aucun article.

**5. Configurez votre veille.**  
Créez une collection, par exemple « Actualités », associez-lui un salon et une fréquence de 12 h ou 24 h. Ajoutez vos flux dans **Flux RSS**, rattachez-les à la collection et choisissez votre présentation dans **Présentation Discord**.

**6. Démarrez les envois.**  
Quand les salons et réglages sont prêts, cliquez sur **Démarrer les envois** dans **Paramètres → Général**. La collecte seule est possible sans publication Discord. Le premier relevé établit un historique sans inonder vos salons ; seuls les nouveaux articles éligibles découverts après l'activation sont automatiquement envoyés.

### Organiser sa veille avec les collections

Une collection définit une politique commune à plusieurs flux : fréquence, salons Discord, filtres de diffusion et présentation. Un flux sans collection peut conserver ses propres réglages. Si plusieurs collections ont des fréquences définies, la plus courte s'applique.

Exemple de configuration (à adapter librement) :

| Collection | Fréquence | Salon | Filtre |
| :--- | :--- | :--- | :--- |
| Actualités | 12 h | `#actualites` | Aucun |
| Logiciels | 24 h | `#versions` | Exclure les versions bêta |
| Podcasts | 12 h | `#podcasts` | Aucun |

#### Trois niveaux de contrôle éditorial

| Où ? | Ce que vous choisissez |
| :--- | :--- |
| **Flux RSS → Modifier → Filtres** | Inclure/exclure des catégories RSS et exclure des fragments d'URL. Une exclusion est prioritaire. |
| **Paramètres → Collections → Diffusion** | Filtrer, salon par salon, par mots inclus/exclus ; sélectionner le champ et le mode de correspondance. |
| **Publications** | Bloquer individuellement un article ou réautoriser ses futures diffusions. |

<div align="center">

<img src=".github/readme/editorial-filters.jpg" alt="Filtres par catégorie RSS et fragments d’URL" width="420">

*Filtres éditoriaux d'un nouveau flux — capture réelle.*

</div>

Les articles exclus ou bloqués restent visibles en niveaux de gris, avec leur motif. La décision éditoriale est distincte du statut de l'envoi : un article déjà envoyé garde son historique si vous le bloquez ensuite. Le blocage ne supprime pas le message Discord déjà publié.

Un envoi manuel vers un salon affecté peut contourner le filtre de diffusion de ce salon, mais pas les exclusions du flux ni le blocage individuel. Il peut créer une nouvelle copie d'un message déjà publié.

### Créer vos publications Discord

| Format | Utilisation |
| :--- | :--- |
| **Carte moderne — Components V2** | Image en tête dans un conteneur, texte structuré, séparateurs, miniature et bouton de lecture. |
| **Embed classique** | Carte Discord traditionnelle, avec auteur, titre, description, image et pied de page daté. |
| **Texte compact** | Notification concise, sans mise en page complexe. |

Dans **Paramètres → Collections → Présentation Discord**, personnalisez la couleur, le nom et l'avatar du webhook, le titre cliquable, le préfixe, la longueur du résumé, la position de la source, la date, les catégories, le pied de page et jusqu'à quatre champs supplémentaires. Selon le format, choisissez les séparateurs, les icônes, le bouton de lecture, le lien sous le média, l'affichage silencieux ou le spoiler.

<div align="center">

<img src=".github/readme/discord-preview.jpg" alt="Atelier de présentation Discord avec aperçu en temps réel d’une carte moderne" width="900">

*Atelier Discord — capture réelle de l'interface 0.6.6 avec un article fictif.*

</div>

L'aperçu utilise un article fictif ou un article réellement collecté. La largeur et le rendu final dépendent du client Discord ; l'application ne peut pas rendre directement cliquable l'image d'un embed vers une autre URL, mais propose un titre cliquable et un lien de lecture sous le média.

**Illustrations.** Le moteur exploite les médias du flux puis, si autorisé, les métadonnées publiques de l'article, avec un budget limité de recherches. Il privilégie les images adaptées et peut améliorer l'illustration au moment de publier. Les fichiers admissibles peuvent être joints au message (jusqu'à 3 Mio), avec repli vers une URL distante en cas de refus explicite. Les sites protégés, fichiers indisponibles et restrictions Discord peuvent empêcher l'affichage. Le moteur ne contourne pas les protections d'accès.

Vous pouvez vérifier une image ou demander la récupération des images d'un flux (ou de tous les flux) depuis l'interface, **sans renvoyer les articles sur Discord**.

### Collecte, diagnostic et fiabilité

Le workflow est planifié toutes les 30 min de 8 h à 22 h et toutes les heures la nuit (heure de Paris). Il ne consulte que les sources arrivées à échéance, nouvelles ou dont l'adresse a changé. Un réglage de 12 h ne signifie donc pas un envoi toutes les 30 minutes. GitHub peut retarder une exécution.

- **Actualiser le journal** relit les résultats ; ne déclenche pas la collecte.
- **Diagnostic → Collecter ce flux maintenant** demande explicitement une collecte forcée de ce flux.
- Les changements de code et nouvelles releases ne forcent pas une collecte.
- La file persistante conserve les envois en attente et déduplique les liens canoniques par salon. Dix messages maximum par salon et par exécution.
- Les refus temporaires explicites peuvent être retentés. Un résultat ambigu est marqué **À vérifier dans Discord**, afin de limiter les doublons. Vérifiez le salon avant un nouvel envoi manuel.
- Les demandes manuelles passent par GitHub Actions : elles ne sont pas nécessairement immédiates. Le journal suit leur état et permet d'accéder au workflow.
- La mise en pause de l'envoi ne suspend pas la collecte. La reprise n'effectue pas de rattrapage automatique des articles de la période de pause.

Le diagnostic indique notamment le dernier relevé, la prochaine échéance, les erreurs et la présence d'illustrations. Les publications sont synchronisées à l'ouverture, au retour dans l'application et périodiquement lorsqu'elle reste visible.

### Sécurité, confidentialité et coûts

- Les webhooks sont chiffrés avant transfert par LibSodium vers **GitHub Actions Secrets**. Les URLs ne figurent pas dans la configuration ou le journal.
- Le Desktop conserve le jeton GitHub dans le gestionnaire d'identifiants Windows, sans Windows Hello. Sur l'aperçu web, un jeton reste en mémoire pendant la session ; l'enregistrement de la configuration est manuel.
- Un dépôt public expose ses fichiers **et son historique** : noms des salons, sources, réglages et journal. Pour une veille confidentielle, utilisez un dépôt privé indépendant. Cela ne rend pas les articles publiés dans Discord privés : l'accès dépend du salon.
- N'ajoutez jamais de jeton ou de lien de flux contenant des secrets à un fichier. Après suppression d'un salon, révoquez son webhook dans Discord et supprimez son secret dans GitHub si vous n'en avez plus l'usage.
- Le Desktop ne nécessite aucune instance Pages. GitHub Actions est soumis aux conditions et quotas du forfait : surveillez la consommation, particulièrement sur un dépôt privé. Les workflows de collecte et d'envoi utilisent `ubuntu-slim`.

### Aperçu web et mises à jour

L'[aperçu web officiel](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) permet d'explorer l'interface et le journal public. Pour votre propre instance publique, activez GitHub Pages depuis `main`, dossier `/docs`. Sans connexion, les changements restent locaux. Pour administrer une instance privée, privilégiez le Desktop.

Le Desktop recherche les releases officielles au démarrage et depuis **Paramètres → Général → Version et mises à jour**. Sur confirmation, il télécharge la nouvelle version, vérifie le digest SHA-256 publié par GitHub, conserve une copie de secours puis redémarre. Cette vérification n'est pas une signature de code. Les versions antérieures à 0.5.0 nécessitent un remplacement manuel.

### Développement et contribution

Le projet évolue vers une application de veille accessible, sans dépendance à l'IA. Les contributions, retours et rapports de bugs sont bienvenus via les [issues](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/issues).

Le moteur utilise Node.js 24 et l'interface HTML/CSS/JavaScript est embarquée dans Tauri (Rust).

```sh
npm ci --ignore-scripts
npm test
npm run preview
npm run collect -- config/example.json runtime/status.local.json --force
npm run migrate -- path/to/legacy/feeds.json config.local.json
```

La commande de collecte locale ci-dessus n'envoie pas de message Discord. La migration depuis [RSS Discord Bridge](https://github.com/Gabryel666/RSS-Discord-Bridge) ne récupère pas les secrets et ne déclenche aucun envoi.

Pour compiler le Desktop sous Windows (Rust, Node.js et prérequis Tauri installés) :

```sh
npx --yes @tauri-apps/cli@2 build --no-bundle
```

Voir [CHANGELOG.md](CHANGELOG.md) pour les évolutions de version, et [LICENSE](LICENSE) pour les conditions de la licence MIT.

[↑ Retour en haut](#rss-discord-bridge-next) · [English version ↓](#english)

---

## English

### A news monitoring workflow that keeps running even when your PC is off

RSS Discord Bridge Next turns news feeds into Discord posts. Follow blogs, specialist websites, YouTube channels or software releases, group your sources by topic and decide **what gets published, where, how often and in what format**.

The Windows application is your control center. GitHub Actions collects and delivers articles independently. No bot to host, no always-on home server, no AI model or summarization service.

**Works with both public and private GitHub repositories.** The web preview is optional; the Windows application is the recommended administration interface.

The application currently uses French interface labels; their English meanings are provided throughout this guide. Explore the [Windows screenshot gallery](#application-windows-en-images) above (with bilingual captions), the [Discord live preview](.github/readme/discord-preview.jpg) and [editorial filters](.github/readme/desktop-source-filters.webp).

### What you can do

| Workspace | Purpose |
| :--- | :--- |
| **Overview (Vue d'ensemble)** | Monitor active sources, collected articles and errors. |
| **Feeds (Flux RSS)** | Add, edit, pause, filter and diagnose sources; view the latest article date and next scheduled check. |
| **Publications** | Browse the journal in card or list view, check illustrations, see delivery status, block or resend an article. |
| **Settings (Paramètres)** | Manage collections, Discord channels, post templates, the GitHub token, updates and delivery activation. |

#### Supported sources

| Source | Address to enter |
| :--- | :--- |
| RSS / Atom | Public XML feed URL |
| YouTube | Channel, handle or video URL; the application identifies the channel feed. |
| YouTube playlist | Explicit feed URL: `https://www.youtube.com/feeds/videos.xml?playlist_id=ID` |
| GitHub | Repository URL or `https://github.com/OWNER/REPO/releases.atom` |
| GitLab | GitLab.com project URL or `/-/releases.atom` |

YouTube discovery depends on access to public YouTube metadata. GitHub and GitLab URLs are converted into release feeds. Releases from the repository hosting your collector are accessible through the internal GitHub Actions token, even in a private repository; potentially private release notes are not copied. Other sources must be publicly accessible and never receive this token.

### How it works

```mermaid
flowchart LR
    A["RSS · Atom · YouTube · Releases"] --> B["GitHub Actions"]
    B --> C["Journal + persistent queue"]
    C --> D["Discord"]
    E["Windows application"] --> F["GitHub configuration"]
    F --> B
    C --> E
    G["GitHub Secrets"] --> D
    C -. "public journal" .-> H["Optional web preview"]
```

- **`main` branch**: code and configuration in `config/live.json`.
- **`runtime` branch**: journal `status.json` and delivery queue `delivery.json`, updated by workflows.
- **GitHub Secrets**: Discord webhooks, separate from configuration files.
- **Windows**: portable Tauri interface for GitHub connection and management. Close it once changes are synchronized.

### Quick start

**1. Prepare your own GitHub repository.**

| Your requirement | Recommended choice |
| :--- | :--- |
| Share code and public news monitoring | Public fork or new public repository; Pages optional. |
| Keep settings and the journal confidential | Independent copy in a new private repository; use Desktop without Pages. |

A GitHub fork of a public repository remains public: for a private instance, create an [independent copy](https://docs.github.com/en/repositories/creating-and-managing-repositories/duplicating-a-repository). Choose repository visibility **before** adding your configuration. Pages availability depends on your plan; the bridge does not require a web page.

> [!IMPORTANT]
> The official repository currently also serves as a development repository. Before enabling Actions on your copy, inspect `config/live.json`, remove sources, collections and channels that are not yours, and keep `settings.publishEnabled` set to `false`. [config/example.json](config/example.json) illustrates the configuration structure. Do not import another instance's `runtime` history. Configure webhooks for your own repository. A clean public distribution without personal settings will be prepared separately.

Enable GitHub Actions in your repository, including scheduled workflows (disabled by default on forks). Keep the configuration on `main` and allow workflows to write their journal to `runtime`.

**2. Download Desktop.**  
From the [official releases](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases/latest), download `RSS-Discord-Bridge-Next-Windows-x64.exe` and `SHA256SUMS.txt`. Windows 10/11 x64 and WebView2 are required. Place the executable in a writable folder and run it. The application is unsigned; verify its origin and checksum before running it.

**3. Connect GitHub.**  
In **Settings → General → GitHub connection** (Paramètres → Général → Connexion GitHub), enter your repository (`owner/name`) and create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to that repository, with these repository permissions:

| Permission | Access | Purpose |
| :--- | :--- | :--- |
| Contents | Read and write | Read configuration and journal; save settings. |
| Actions | Read and write | Monitor workflows and trigger tests or manual operations. |
| Secrets | Read and write | Create and manage Discord channel secrets. |

The token is stored in Windows Credential Manager and the connection is restored on startup if the token remains valid. Desktop configuration changes are synchronized automatically; check that the status shows **GitHub connecté** before closing.

**4. Prepare a Discord channel.**  
Create a webhook in the Discord channel integration settings. In **Settings → Discord channels** (Paramètres → Salons Discord), add the channel, save it and connect its webhook. Send a test message: no article will be published.

**5. Configure your monitoring.**  
Create a collection, for example “News,” assign a channel and a frequency of 12 or 24 hours. Add feeds using **Flux RSS**, assign them to your collection and choose the presentation under **Présentation Discord**.

**6. Start delivery.**  
Once your channels and settings are ready, click **Démarrer les envois** (Start delivery) in Settings → General. Collection can run without Discord delivery. The initial fetch establishes history without flooding the channels; only eligible new items discovered after activation are automatically delivered.

### Organize your monitoring with collections

A collection defines a shared policy for multiple feeds: frequency, Discord channels, delivery filters and presentation. Unassigned feeds can retain their individual settings. When multiple collections define frequencies, the shortest applies.

Example configuration (adapt freely):

| Collection | Frequency | Channel | Filter |
| :--- | :--- | :--- | :--- |
| News | 12 h | `#news` | None |
| Software | 24 h | `#releases` | Exclude beta versions |
| Podcasts | 12 h | `#podcasts` | None |

#### Three levels of editorial control

| Where? | What you control |
| :--- | :--- |
| **Feeds → Edit → Filters (Filtres)** | Include/exclude RSS categories and exclude URL fragments. Exclusions take precedence. |
| **Settings → Collections → Delivery (Diffusion)** | Per-channel inclusion/exclusion keywords, matching field and match mode. |
| **Publications** | Block an individual article or allow future delivery again. |

Excluded or blocked articles remain visible in grayscale, with the reason. Editorial decisions are distinct from delivery status: an already published article retains its history if blocked afterwards. Blocking does not delete an existing Discord message.

A manual send to an assigned channel can bypass that channel's delivery filter, but not feed-level exclusions or individual blocks. It can create a new copy of an already published message.

### Design your Discord posts

| Format | Purpose |
| :--- | :--- |
| **Modern card — Components V2** | Media first in a container, structured text, separators, thumbnail and read button. |
| **Classic embed** | Traditional Discord card with author, linked title, description, image and dated footer. |
| **Compact text** | Concise notification with minimal formatting. |

In **Settings → Collections → Discord presentation** (Présentation Discord), customize the color, webhook name and avatar, linked title, prefix, summary length, source position, date, categories, footer and up to four additional fields. Depending on the format, choose separators, icons, read button, link below media, silent delivery or spoiler display.

The preview uses a sample or a collected article. Width and final rendering depend on the Discord client. The application cannot directly turn an embed image into a link to another URL, but offers a clickable title and a reading link below the media.

**Images.** The engine uses feed media and, when allowed, public article metadata with a limited lookup budget. It prioritizes suitable images and can improve illustrations at delivery time. Eligible files can be attached to a message (up to 3 MiB), with a remote-URL fallback after an explicit rejection. Protected websites, unavailable files and Discord restrictions may prevent display. The engine does not bypass access protections.

You can check an individual image or request image retrieval for a feed or all feeds from the interface **without resending articles to Discord**.

### Collection, diagnostics and reliability

The workflow is scheduled every 30 minutes between 8 am and 10 pm and hourly overnight (Paris time). It polls only due sources, new sources or those whose URL changed. A 12-hour setting therefore does not mean delivery every 30 minutes. GitHub may delay a run.

- **Refresh journal (Actualiser)** reloads results; it does not collect feeds.
- **Diagnostic → Collect this feed now** explicitly requests a forced collection of that feed.
- Code changes and new releases do not force collection.
- The persistent queue retains pending sends and deduplicates canonical links per channel. A maximum of ten messages per channel per run is delivered.
- Explicit transient failures may be retried. Ambiguous outcomes are marked **À vérifier dans Discord** (Check in Discord) to limit duplicates. Check the channel before sending again.
- Manual requests run through GitHub Actions and may not be immediate. The journal tracks their status and links to the workflow.
- Pausing delivery does not pause collection. Resuming does not automatically backfill articles from the paused period.

Diagnostics include last poll, next due time, errors and image availability. Publications synchronize when the application opens, regains focus and periodically while visible.

### Security, privacy and costs

- Webhooks are encrypted with LibSodium before being transferred to **GitHub Actions Secrets**. Webhook URLs are not stored in configuration or journal files.
- Desktop stores the GitHub token in Windows Credential Manager, without Windows Hello. In the web preview, a token stays in session memory and saving is manual.
- Public repositories expose files **and their history**: channel names, sources, settings and journal. Use an independent private repository for confidential monitoring. Discord posts are not automatically private; visibility depends on the channel.
- Never put a token or a feed URL containing secrets into a file. After removing a channel, revoke its Discord webhook and delete its GitHub secret if no longer needed.
- Desktop does not require Pages. GitHub Actions is subject to plan terms and quotas: monitor usage, especially on private repositories. Collection and publishing workflows use `ubuntu-slim`.

### Web preview and updates

The [official web preview](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) lets you explore the interface and public journal. For your own public instance, enable GitHub Pages from `main`, folder `/docs`. Without a connection, changes remain local. Use Desktop to administer a private instance.

Desktop checks official releases at startup and under **Settings → General → Version and updates** (Version et mises à jour). After confirmation, it downloads the update, verifies the GitHub-published SHA-256 digest, keeps a backup copy and restarts. This is not code signing. Versions earlier than 0.5.0 require manual replacement.

### Development and contributions

The project aims to provide accessible news monitoring without AI dependencies. Contributions, feedback and bug reports are welcome through [issues](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/issues).

The engine uses Node.js 24 and the HTML/CSS/JavaScript interface is embedded in Tauri (Rust).

```sh
npm ci --ignore-scripts
npm test
npm run preview
npm run collect -- config/example.json runtime/status.local.json --force
npm run migrate -- path/to/legacy/feeds.json config.local.json
```

The local collection command above does not send Discord messages. Migration from [RSS Discord Bridge](https://github.com/Gabryel666/RSS-Discord-Bridge) does not import secrets or trigger delivery.

To build Desktop on Windows (with Rust, Node.js and the Tauri prerequisites installed):

```sh
npx --yes @tauri-apps/cli@2 build --no-bundle
```

See [CHANGELOG.md](CHANGELOG.md) for version history and [LICENSE](LICENSE) for the MIT license terms.

---

<div align="center">

**RSS Discord Bridge Next** · Open source · [Latest release](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/releases/latest) · [Français](#français)

</div>
