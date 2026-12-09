# Docket

An AI-assisted legal request inbox. In-house lawyers triage requests from colleagues, with an AI draft reply beside every request.

> **Portfolio project.** All data is fictional. Nothing here is legal advice.

Inspired by Neomatter (YC Fall 2026). Docket uses its own name, branding and design.

## Status

Week 1: foundations, in progress.

## Stack

React 19, TypeScript (strict), Vite. More tools are added as the build progresses: see the PRD milestones.

## Run it locally

Requires Node 22 or later.

```bash
npm install
npm run dev
```

## Scripts

| Script                 | What it does                        |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Start the dev server                |
| `npm run build`        | Type-check and build for production |
| `npm run typecheck`    | Type-check only                     |
| `npm run lint`         | Lint with oxlint (warnings fail)    |
| `npm run format`       | Format with Prettier                |
| `npm run format:check` | Check formatting without writing    |
