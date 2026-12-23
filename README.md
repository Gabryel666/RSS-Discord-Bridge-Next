# RSS Discord Bridge Next

An editorial-minded, open-source RSS-to-Discord manager running on GitHub alone. No server, no AI.

**Status: 0.2.0-alpha.1 — live feed collection with simulation only.** RSS and Atom fetching is now real. Discord is intentionally disconnected: previews and routing rules never post messages.

## Dashboard

[Open the application](https://gabryel666.github.io/RSS-Discord-Bridge-Next/). GitHub Actions collects public sources from `config/live.json`, with a 15-minute scheduler and per-source intervals. Results are published as a bounded JSON journal on the separate `runtime` branch.

The dashboard can read the public journal without credentials. Connect from Settings with a fine-grained GitHub token restricted to your repository (Contents: read and write) to edit live configuration; the token is kept in memory, never in storage or the repository. Changes are committed explicitly using the file's current SHA and trigger a new collection on GitHub. All committed feed URLs, metadata and article previews are public; do not enter private RSS links, credentials, or Discord webhooks.

## Local development

```sh
npm ci --ignore-scripts
npm test
npm run preview
npm run collect -- config/live.json runtime/status.local.json --force
npm run migrate -- path/to/legacy/feeds.json config.local.json
```

The migration command creates a new file, never overwrites an existing file, keeps legacy routing groups, disables destinations and sets simulation mode. It intentionally does not import credentials or assume all historic articles have been delivered.

## Roadmap
- [x] Data model: sources, collections, destinations, rules
- [x] Rule evaluation, URL normalization, per-destination delivery identity
- [x] Safe migration from RSS Discord Bridge
- [x] Editorial dashboard preview, simple and advanced modes
- [x] RSS/Atom fetching, conditional requests, public source status and bounded journal
- [x] GitHub configuration editing with an optional scoped token
- [ ] Feed discovery, real-time source testing and richer diagnostics
- [ ] Persistent delivery journal and bounded retries
- [ ] Encrypted webhook secret management and live Discord delivery
- [ ] Visual rule and template editors, OPML, bilingual interface
- [ ] Installation wizard, backups and complete documentation

## Architecture
Node.js 24 core, static dashboard, GitHub Pages and GitHub Actions. Configuration lives on main, public journal on runtime; credentials must never be committed. Scheduled collection is best effort. The bounded 500-article preview journal is not a permanent delivery ledger.

## Français
Projet indépendant de [RSS Discord Bridge](https://github.com/Gabryel666/RSS-Discord-Bridge). L'objectif est de centraliser sources, collections, destinations et règles de diffusion depuis un tableau de bord éditorial accessible gratuitement sur GitHub. Cette alpha récupère de vrais flux et présente leurs articles, mais n'envoie rien sur Discord.

Licence MIT.
