# DoseGraph — Standalone

Medication dose visualizer as % of FDA maximum daily dose.
Self-contained Node.js app. No database, no build step, no framework.

## Stack

| Layer     | Technology             | Why                          |
|-----------|------------------------|------------------------------|
| Server    | Node.js + Express      | Single dependency            |
| Frontend  | Vanilla JS (ES2020+)   | No build step, works offline |
| Charts    | Chart.js 4 via CDN     | Loaded from jsdelivr         |
| Storage   | JSON files in ./data/  | Zero setup, fully portable   |

## Quick Start

```bash
# 1. Open in VS Code and open terminal
npm install        # installs express (only)
node server.js     # start server

# Dev mode (auto-restarts on file changes — Node 18+)
node --watch server.js
```

Open http://localhost:3000 in your browser.

## File Structure

```
dosegraph-standalone/
├── server.js            ← REST API (drugs, doses, profiles)
├── package.json         ← express only
├── data/
│   ├── drugs.json       ← drug library (editable, pre-seeded with 25 drugs)
│   ├── doses.json       ← dose log (auto-created, append-only)
│   └── profiles.json    ← saved medication profiles (auto-created)
└── public/
    ├── index.html       ← app shell + Chart.js CDN script tag
    ├── app.js           ← all frontend logic (fetch, chart, state)
    └── style.css        ← minimal styles, no framework
```

## API Endpoints

All return / accept JSON.

### Drugs
| Method | Path            | Description            |
|--------|-----------------|------------------------|
| GET    | /api/drugs      | List drugs (?q= search)|
| POST   | /api/drugs      | Add a drug             |
| DELETE | /api/drugs/:id  | Remove a drug          |

### Doses
| Method | Path            | Description                        |
|--------|-----------------|------------------------------------|
| GET    | /api/doses      | List doses with % of max computed  |
| POST   | /api/doses      | Log a dose                         |
| DELETE | /api/doses/:id  | Delete a dose entry                |

### Profiles
| Method | Path              | Description            |
|--------|-------------------|------------------------|
| GET    | /api/profiles     | List saved profiles    |
| POST   | /api/profiles     | Save a new profile     |
| PUT    | /api/profiles/:id | Update a profile       |
| DELETE | /api/profiles/:id | Delete a profile       |

### Example: Log a dose (curl)
```bash
curl -X POST http://localhost:3000/api/doses \
  -H "Content-Type: application/json" \
  -d '{ "drugId": 6, "amountMg": 40, "takenAt": "2026-03-22T08:00:00Z" }'
```

### Example: Save a profile (curl)
```bash
curl -X POST http://localhost:3000/api/profiles \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Patient A — Current",
    "timeframeStart": "2026-02-19",
    "timeframeEnd":   "2026-03-21",
    "medications": [
      { "drug": "Atorvastatin", "dose": "40", "frequency": "1",
        "maxDose": "80", "dateStart": "2025-04-01", "ongoing": true }
    ]
  }'
```

## Adding Drugs

Edit `data/drugs.json` directly or use the Drug Library tab in the UI.

Drug object shape:
```json
{
  "id": 26,
  "name": "Brand Name",
  "genericName": "Generic Name",
  "drugClass": "Drug Class",
  "maxDailyDose": 100,
  "maxSingleDose": 50,
  "unit": "mg",
  "notes": "Clinical notes"
}
```

## Extending / Codex Notes

- **server.js** — pure Node.js + express, no TypeScript, easy to extend
- **public/app.js** — single file, all functions top-level, no bundler
- **public/index.html** — Chart.js loaded from CDN; swap to local file for offline use
- **data/*.json** — replace with SQLite (`better-sqlite3`) or PostgreSQL (`pg`)
  for multi-user or larger datasets; API shape stays identical
