# Football Stats

Football statistics application built with NestJS (backend) and Next.js (frontend).

## Project structure

- `backend/` — NestJS API.
- `frontend/` — Next.js application and UI Kit.
- `database/` — SQL schema.
- `docs/` — project documentation.

## Requirements

- Node.js LTS
- npm

## Run the backend

Open PowerShell in the project root and run:

```powershell
cd .\backend
npm.cmd install
npm.cmd run start:dev
```

The API listens on `http://localhost:3001/api`.

## Run the frontend

Open a second PowerShell window in the project root and run:

```powershell
cd .\frontend
Copy-Item .env.example .env.local
npm.cmd install
npm.cmd run dev
```

Open `http://localhost:3000`.

## Main pages

- `/` — dashboard
- `/matches` — matches
- `/competitions` — competitions
- `/teams` — teams
- `/statistics` — statistics
- `/import` — data import
- `/settings` — settings
- `/ui-kit` — reusable UI components
