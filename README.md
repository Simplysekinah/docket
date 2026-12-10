# Docket

An AI-assisted legal request inbox. In-house lawyers triage requests from colleagues, with an AI draft reply beside every request.

> **Portfolio project.** All data is fictional. Nothing here is legal advice.

Inspired by Neomatter (YC Fall 2026). Docket uses its own name, branding and design.

## Status

Week 1: foundations, in progress.

## Stack

React 19, TypeScript (strict), Vite, Tailwind CSS v4, Zod, Vitest. More tools are added as the build progresses.

## Design tokens

All colours, type sizes, radii and motion live in [`src/styles/tokens.css`](src/styles/tokens.css). Each colour is defined once with `light-dark()`, so the theme follows the system setting with no JavaScript, and `<html data-theme="light|dark">` overrides it. Tailwind's default palette is removed, so only token colours can be used. Every text colour meets WCAG AA (4.5:1) on every background in both themes.

## Data model

The five entities (LegalRequest, Message, Draft, Person, PolicyDoc) are Zod schemas in [`src/domain/schemas.ts`](src/domain/schemas.ts), and their TypeScript types are derived from them. The fixed value sets (status, category, urgency and its response deadline) and their display labels are in [`src/domain/values.ts`](src/domain/values.ts).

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
| `npm test`             | Run unit tests once (Vitest)        |
| `npm run lint`         | Lint with oxlint (warnings fail)    |
| `npm run format`       | Format with Prettier                |
| `npm run format:check` | Check formatting without writing    |
