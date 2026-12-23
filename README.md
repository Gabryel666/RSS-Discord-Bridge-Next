<div align="center">

# ◔ RSS Discord Bridge Next

### Your sources. Your channels. Your rules.

*La veille RSS vers Discord, sans serveur ni IA.*

[![Ouvrir l’application](https://img.shields.io/badge/OUVRIR_L%E2%80%99APPLICATION-41634f?style=for-the-badge&logo=rss&logoColor=white)](https://gabryel666.github.io/RSS-Discord-Bridge-Next/)

[![Licence MIT](https://img.shields.io/badge/Licence-MIT-d4ae73)](LICENSE) [![GitHub Actions](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml/badge.svg)](https://github.com/Gabryel666/RSS-Discord-Bridge-Next/actions/workflows/ci.yml) ![Version](https://img.shields.io/badge/Version-0.3.0--alpha.1-41634f)

[**Accéder directement à l’application**](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) · [Documentation et code](https://github.com/Gabryel666/RSS-Discord-Bridge-Next) · [English ↓](#english)

</div>

---

> [!NOTE]
> **Version alpha.** La collecte RSS/Atom, le journal, les miniatures et les réglages sont disponibles. La gestion des secrets GitHub et le test Discord sont implémentés. La publication automatique des articles reste volontairement désactivée.

## Votre veille, simplement

| **Sources** | **Publications** | **Paramètres** |
|:---|:---|:---|
| Ajoutez vos flux RSS, Atom, vidéos et releases. Choisissez leurs collections et salons Discord directement depuis Actions. | Consultez les articles réellement collectés, leurs images, leurs liens et leurs destinations simulées. | Configurez les collections, leurs modèles Discord et les webhooks protégés par GitHub Secrets. |

- Sources actives, date du dernier article et diagnostic de collecte.
- Habillage Discord par collection : couleur, présentation compacte ou enrichie, source, miniature et date.
- Mode simple et mode avancé pour les filtres par destination.
- Aucune installation locale nécessaire pour utiliser le tableau de bord.
- Aucune IA et aucun serveur à maintenir.

## Démarrer

1. [Ouvrez l’application](https://gabryel666.github.io/RSS-Discord-Bridge-Next/) pour explorer le tableau de bord public.
2. Pour votre propre instance, créez un fork public du dépôt, activez Actions puis GitHub Pages depuis la branche `main`, dossier `/docs`.
3. Dans **Paramètres → Général**, connectez votre instance avec un jeton GitHub fine-grained limité au dépôt. Autorisations : Contents (lecture/écriture), Secrets (lecture/écriture), Actions (lecture/écriture pour le test).
4. Dans **Paramètres → Destinations Discord**, ajoutez une destination, enregistrez la configuration, puis collez le webhook. Il est chiffré localement avec LibSodium avant son transfert vers GitHub Secrets.
5. Le bouton **Tester** lance un unique message Discord via GitHub Actions. Vérifiez le résultat dans Actions. Les articles ne sont pas diffusés automatiquement dans cette alpha.
6. Dans **Sources → Actions**, affectez le flux à sa collection et à un ou plusieurs salons. Enregistrez sur GitHub.

> [!IMPORTANT]
> Les sources, noms, réglages et journaux d'un dépôt public sont publics. N'y inscrivez jamais de flux privés, d'identifiants ou de webhooks. Les URL de webhooks sont conservées uniquement dans GitHub Secrets ; le jeton d'administration reste en mémoire pendant la session. Une suppression de destination ne supprime pas automatiquement son secret : révoquez-le dans Discord et supprimez-le dans GitHub Secrets si nécessaire.

## Comment ça fonctionne

```mermaid
flowchart LR
    A["RSS / Atom / YouTube"] --> B["GitHub Actions"]
    B --> C["Journal runtime"]
    C --> D["GitHub Pages"]
    D --> E["Configuration main"]
    E --> B
    D --> F["GitHub Secrets"]
    F --> G["Test Discord"]
```

Le moteur Node.js 24 vérifie les sources arrivées à échéance selon un planificateur à 15 minutes. GitHub Pages affiche le journal public de la branche `runtime`. L'application utilise une bibliothèque LibSodium intégrée localement : aucun script CDN pour le chiffrement.

## Développement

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
| ⏳ | File de diffusion persistante, publication automatique et reprise |
| ⏳ | Import OPML, traduction anglaise complète, découverte des flux, assistant d'installation |

## English

RSS Discord Bridge Next is an open-source GitHub-only RSS-to-Discord manager with an editorial dashboard, collections, per-feed destinations, filters and encrypted webhook secret provisioning. [Open the dashboard](https://gabryel666.github.io/RSS-Discord-Bridge-Next/).

**Alpha:** live feed collection and a public preview journal are available. Discord webhook test messages can be explicitly triggered after configuring secrets; automatic feed delivery remains disabled. Do not commit credentials or private RSS links. Set up your own public fork with Pages on main/docs, enable Actions and connect a repository-scoped GitHub token. The code is MIT licensed.

---

<div align="center">

**RSS Discord Bridge Next** · Open source · [GitHub](https://github.com/Gabryel666/RSS-Discord-Bridge-Next)

</div>
