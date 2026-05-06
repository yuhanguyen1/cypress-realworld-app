# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Stack & layout

Full-stack TypeScript demo app used to showcase Cypress patterns. **Yarn Classic v1 only** (Yarn Modern is not supported). Node `^20 || ^22 || ^24`.

- `src/` — React 18 + Material UI frontend, bundled by Vite. Routing via `react-router` v5.
- `backend/` — Express 4 API run via `ts-node` (no build step). REST routes (`/users`, `/transactions`, `/bankAccounts`, `/contacts`, `/likes`, `/comments`, `/notifications`, `/bankTransfers`) plus a GraphQL endpoint at `/graphql` (schema in `backend/graphql/schema.graphql`).
- `data/database.json` — the entire "database". Managed via `lowdb` (synchronous file writes). `database-seed.json` is copied over `database.json` on every `yarn dev` / `yarn start` (via the `predev` / `prestart` hooks). **Never hand-edit `database.json` expecting persistence** — it is overwritten on every dev start and between Cypress E2E tests.
- `cypress/tests/{api,ui,ui-auth-providers,demo}` — E2E and API specs.
- `src/**/*.cy.tsx` — Cypress component tests, co-located next to the component.
- `src/__tests__/` and `src/utils/__tests__/` — Vitest unit tests.

## Common commands

```bash
yarn dev                  # frontend (3000) + API (3001) with watch
yarn start:empty          # same, but with empty DB seed
yarn cypress:open         # open Cypress runner (E2E)
yarn cypress:run          # run all E2E specs headless
yarn cypress:run --spec 'cypress/tests/ui/transaction-feeds.spec.ts'  # single spec
yarn test:api             # run only API specs
yarn cypress:run:component        # run all component (.cy.tsx) specs
yarn cypress:run --component --spec 'src/components/SignInForm.cy.tsx'  # single component spec
yarn test:unit            # vitest watch mode
yarn test:unit:ci         # vitest single run
yarn types                # tsc --noEmit (also runs as pre-push hook)
yarn lint                 # eslint + prettier --check
yarn prettier             # prettier --write
yarn db:seed              # regenerate data/database-seed.json from faker
yarn list:dev:users       # print id/username of seeded users
```

Default login: any seeded user, password `s3cret`.

To run with a 3rd-party auth provider (Auth0/Okta/Cognito/Google), the corresponding `src/index.<provider>.tsx` must replace `src/index.tsx`, then use `yarn dev:auth0` / `dev:okta` / `dev:cognito` / `dev:google`. Only the matching `cypress/tests/ui-auth-providers/<provider>.spec.ts` will pass on those branches; all other specs will fail.

## Architecture notes

**XState drives all client state.** Each domain has its own machine in `src/machines/` (`authMachine`, `bankAccountsMachine`, `publicTransactionsMachine`, `personalTransactionsMachine`, `contactsTransactionsMachine`, `transactionFiltersMachine`, `createTransactionMachine`, `notificationsMachine`, etc.). `authService` is an `interpret()`'d singleton; the rest are spawned via `useMachine` inside containers. **Containers** (`src/containers/`) own machines and pass services down; **components** (`src/components/`) are dumb-ish UI. Reducers/redux are not used.

**Cypress hooks into XState.** `App.tsx` exposes `window.authService` when `window.Cypress` is present, and other containers do the same for their machines (see `cypress/global.d.ts` for the full list: `createTransactionService`, `publicTransactionService`, `contactTransactionService`, `personalTransactionService`). Custom commands like `cy.loginByXstate`, `cy.logoutByXstate`, `cy.switchUserByXstate`, `cy.createTransaction` send events directly into these machines instead of driving the UI. When adding a new machine that tests need to manipulate, expose it on `window` under `if (window.Cypress)` and update `cypress/global.d.ts`.

**Data access from tests.** `cy.database('find'|'filter', entity, query)` and the `db:seed` task hit `/testData/*` routes (mounted in `backend/app.ts` only when `NODE_ENV` is `test` or `development`). Between E2E tests, the database is reseeded via `cy.task('db:seed')` (called in `beforeEach` of most specs) — do not assume state survives across tests.

**Custom command conventions.** Use `cy.getBySel('foo')` / `cy.getBySelLike('foo')` instead of class/id selectors; the codebase relies on `data-test` attributes. Add new selectors as `data-test="..."` props.

**Code coverage** is collected via `vite-plugin-istanbul` (frontend) and `nyc` wrapping `ts-node` (backend, see the `tsnode` script). The Cypress `@cypress/code-coverage` plugin merges them. `yarn dev:coverage` enables instrumentation; `coverage/index.html` is generated after a `cypress:run`.

**Ports.** Frontend `3000`, backend `3001`. Configurable via `.env` (`PORT`, `VITE_BACKEND_PORT`) and `src/utils/portUtils.ts`. CI assumes the defaults — do not commit changes to `.env` or `cypress.config.ts` ports.

**Vitest config** sets `fileParallelism: false` (see `vite.config.ts`) because unit tests share `data/database.json`. Keep it that way unless you also isolate the fixture.

## Editing gotchas

- Models in `src/models/` are shared by frontend and backend (the Express server imports from `../src/models`). Changing a model affects both sides plus `data/database-seed.json` shape.
- `backend/validators.ts` validates incoming payloads with `express-validator`; keep it in sync with model changes.
- Husky `pre-push` runs `yarn types`. Type errors block pushes.
- Several auth-provider entry points (`src/index.auth0.tsx`, etc.) are intentionally parallel copies of `src/index.tsx` — changes to bootstrap logic usually need to be mirrored.
- `patch-package` runs in `postinstall`; patches live in `patches/`. If you upgrade a patched dep, regenerate the patch.
