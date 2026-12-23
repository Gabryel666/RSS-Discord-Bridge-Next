# RSS Discord Bridge Next

An editorial-minded, open-source RSS-to-Discord manager running on GitHub alone. No server, no AI.

**Status: 0.1.0-alpha.1 — development foundation.** No live fetching, webhook sending or GitHub authentication yet. The preview and rule engine are deliberately offline; nothing is sent to Discord.

## Try it
Open `docs/index.html` through a local static web server or GitHub Pages (main / docs). The dashboard uses an editable demo configuration and browser-local storage; export JSON to keep your changes.

```sh
npm test
npm run preview
npm run migrate -- path/to/legacy/feeds.json config.local.json
```

The migration command creates a new file, never overwrites an existing file, keeps legacy routing groups, disables destinations and sets simulation mode. It intentionally does not import credentials or assume all historic articles have been delivered.

## Roadmap
- [x] Data model: sources, collections, destinations, rules
- [x] Rule evaluation, URL normalization, per-destination delivery identity
- [x] Safe migration from RSS Discord Bridge
- [x] Editorial dashboard preview, simple and advanced modes
- [ ] Real RSS/Atom fetching, conditional requests, feed discovery and diagnostics
- [ ] Persistent delivery journal and bounded retries
- [ ] GitHub API integration and encrypted webhook secret management
- [ ] Scheduled and manual runs, Discord message delivery
- [ ] Visual rule and template editors, OPML, bilingual interface
- [ ] Installation wizard, backups and complete documentation

## Architecture
Node.js 24 core, static dashboard, GitHub Pages and GitHub Actions. Configuration and runtime journal will be separated, credentials never committed. Public repositories expose committed data, including its history; do not put private feeds or webhook URLs in them.

## Français
Projet indépendant de [RSS Discord Bridge](https://github.com/Gabryel666/RSS-Discord-Bridge). L'objectif est de centraliser sources, collections, destinations et règles de diffusion depuis un tableau de bord éditorial accessible gratuitement sur GitHub. La version alpha est une fondation testée et un aperçu hors ligne, pas encore un remplacement opérationnel du projet historique.

Licence MIT.
