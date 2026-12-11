# Docket

[![CI](https://github.com/Simplysekinah/docket/actions/workflows/ci.yml/badge.svg)](https://github.com/Simplysekinah/docket/actions/workflows/ci.yml)

An AI-assisted legal request inbox. In-house lawyers triage requests from colleagues, with an AI draft reply beside every request.

**Live demo: [simplysekinah-legalapp.vercel.app](https://simplysekinah-legalapp.vercel.app)** (opens straight into the inbox, no login)

> **Portfolio project.** All data is fictional. Nothing here is legal advice.

Inspired by Neomatter (YC Fall 2026). Docket uses its own name, branding and design.

## Status

Weeks 1 and 2 are complete. Browse, filter, sort and open any of 1,000 seeded requests by URL:

- **List:** virtualised, so only the rows on screen are in the page, with full keyboard navigation (arrows, Home, End, Page Up and Down, Enter, and j and k).
- **Filters and sort:** status, category, urgency and assignee filters, and newest, oldest or due-soonest sorting, all stored in the URL so a view can be shared or bookmarked.
- **Editing:** change status, category, urgency and assignee in place. Changes show at once and roll back with a message if the save fails.

## Stack

React 19, TypeScript (strict), Vite, Tailwind CSS v4, Zod, React Router, TanStack Query, Zustand, DOMPurify, Mock Service Worker, IndexedDB (idb), TanStack Virtual, Radix UI, Vitest, Testing Library, Playwright. More tools are added as the build progresses.

## Design tokens

All colours, type sizes, radii and motion live in [`src/styles/tokens.css`](src/styles/tokens.css). Each colour is defined once with `light-dark()`, so the theme follows the system setting with no JavaScript, and `<html data-theme="light|dark">` overrides it. Tailwind's default palette is removed, so only token colours can be used. Every text colour meets WCAG AA (4.5:1) on every background in both themes.

## Data model

The five entities (LegalRequest, Message, Draft, Person, PolicyDoc) are Zod schemas in [`src/domain/schemas.ts`](src/domain/schemas.ts), and their TypeScript types are derived from them. The fixed value sets (status, category, urgency and its response deadline) and their display labels are in [`src/domain/values.ts`](src/domain/values.ts).

## Data flow

Components read and write data only through TanStack Query hooks in [`src/api/hooks/`](src/api/hooks/), never with `fetch`. Writes are optimistic: the cache changes first so the UI responds instantly, then the API is called. A failed call restores every cached list and detail to how it was, and the error comes back to the UI to explain. A request that no longer matches a list's filters leaves that list at once, using the same filter rules as the server ([`src/api/filtering.ts`](src/api/filtering.ts)).

## Seed data

The demo is set in **Larinde Technologies**, a fictional 400-person payments and logistics company in Lagos. Every person, company and email address is invented (emails use the reserved `.example` domain), and nothing in the app is legal advice.

[`src/mocks/seed/`](src/mocks/seed/) builds 1,000 requests over 60 days from 25 hand-written templates, 3 lawyers, 40 requesters in 6 departments and 12 internal policy documents. A seeded random generator makes the data identical on every load and in every test. Eight templates have a deliberately flawed AI draft marked Low confidence, so the demo shows that the lawyer, not the AI, has the final say.

## Mock API

The app talks to a REST API at `/api`. By default that API runs inside the browser: [Mock Service Worker](https://mswjs.io) intercepts the calls and answers from an IndexedDB database seeded on first visit, so changes survive a refresh and the demo needs no backend or login.

- The contract (endpoints, request bodies, responses, errors) is one set of Zod schemas in [`src/api/contract.ts`](src/api/contract.ts), shared by the client and the mock server.
- Every response waits 150 to 450 ms, and a configurable share of calls fail on purpose, so loading, error and rollback states are real.
- The client ([`src/api/client.ts`](src/api/client.ts)) validates every response and turns every failure into an `ApiError` with a code the UI can explain.
- To use a real backend instead, set `VITE_USE_MOCK_API=false` (see [`.env.example`](.env.example)). No component changes.

## Run it locally

Requires Node 22 or later.

```bash
npm install
npm run dev
```

For the end-to-end tests, install Playwright's Chromium once with `npx playwright install chromium`.

## Continuous integration and deploys

- **CI:** [GitHub Actions](.github/workflows/ci.yml) runs typecheck, lint, the formatting check, unit and component tests and a production build on every push to `main` and on every pull request. A second job runs the Playwright end-to-end tests in Chromium against the production build, and uploads the report if they fail.
- **Hosting:** Vercel builds `main` to production and gives every pull request its own preview link. [`vercel.json`](vercel.json) sends every path to the app so deep links work, caches hashed assets for a year, and never caches the mock API's service worker.

## Scripts

| Script                 | What it does                        |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Start the dev server                |
| `npm run build`        | Type-check and build for production |
| `npm run typecheck`    | Type-check only                     |
| `npm test`             | Run unit tests once (Vitest)        |
| `npm run test:e2e`     | Run end-to-end tests (Playwright)   |
| `npm run test:e2e:ui`  | Open Playwright's interactive UI    |
| `npm run lint`         | Lint with oxlint (warnings fail)    |
| `npm run format`       | Format with Prettier                |
| `npm run format:check` | Check formatting without writing    |
