# Calendar Ortodox

Serverless Orthodox calendar `.ics` generator and web app designed for iPhone, Android, and web clients. Built-in Romanian Orthodox (BOR) fasting & feast rules, optional Doxologia sync, saint icons/cards, and extensible localization.

## Features
- **Multi-platform `.ics` & Web**: Subscribe via `webcal://` or download calendar feeds.
- **BOR Rules Engine**: Strict computations for moveable feasts, fasting periods, and saints.
- **Saint Icons & Cards**: Inline image attachments (`IMAGE`/`ATTACH`) linking directly to saint cards (`#YYYY-MM-DD`).
- **Extensible Locales**: Add or customize languages by dropping JSON files in `data/locales/*.json`.
- **Zero-Cost Deployment**: Fully static output ready for GitHub Pages, Cloudflare Pages, or Netlify.

## Quick Start

```bash
# Install dependencies
npm install

# Build static output
npm run build

# Run unit tests
npm test

# Sync optional Doxologia feast data for current and next year
npm run sync:doxologia -- --year=2026
```

## Subscription & Integration
- **iOS / iPhone**: Tap the subscribe link or paste your published `webcal://.../calendar.ics` feed into Calendar subscriptions.
- **Android / Google Calendar**: Add calendar via URL link from the generated web app.
- **Saint Images**: Each event includes standard ICS attachment extensions pointing to the saint feast card.

## Adding a New Jurisdiction / Locale
Create a new locale definition file under `data/locales/<code>.json` following the existing BOR schema.

## Deployment
Automated via GitHub Actions workflow (`.github/workflows/deploy.yml`) on every push to `main` or monthly schedule. Alternatively, point any static host (Cloudflare Pages, Netlify) to the `dist/` folder.
