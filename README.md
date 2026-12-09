# HemaScan

AI-assisted microscopic blood smear cell detection and counting dashboard.

## Setup

```bash
npm install
```

## Run

```bash
npm run dev
```

Open `http://localhost:3000`.

## Build

```bash
npm run build
```

## Connecting a Backend API

Cell detection runs in the browser through `src/services/detectionApi.ts` (`analyzeBloodSmear`). To connect a FastAPI + YOLOv8 endpoint, set `VITE_API_BASE_URL` (for example `http://localhost:8000`) or replace the adapter body in `src/services/detectionApi.ts` with a `POST /api/analyze` call.
