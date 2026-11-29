# Agent rules - Community Matrimony

These rules apply to every coding agent and every task in this repository.
`apps/web/AGENTS.md` adds Next.js-specific rules for frontend work.

## Read before you write code

1. [ai/guardrails/ARCHITECTURE.md](ai/guardrails/ARCHITECTURE.md): how the system fits together.
2. [ai/guardrails/REVIEW_AND_PLAN.md](ai/guardrails/REVIEW_AND_PLAN.md): module order, known blockers, what is done.
3. [ai/guardrails/02_DEVELOPMENT_WORKFLOW.md](ai/guardrails/02_DEVELOPMENT_WORKFLOW.md): the loop every task follows.
4. [ai/guardrails/03_CODING_STANDARDS.md](ai/guardrails/03_CODING_STANDARDS.md): the rules the code must follow.
5. The topic doc for your task: [testing](ai/guardrails/04_TESTING_AND_QA.md), [security](ai/guardrails/05_SECURITY.md),
   [Cloudflare](ai/guardrails/06_CLOUDFLARE.md), [config](ai/guardrails/07_ENVIRONMENTS_AND_CONFIG.md), [deployment](ai/guardrails/08_DEPLOYMENT.md).

## Non-negotiable rules

1. **No mock data.** No static, mock or hardcoded business data in the frontend. Every value comes
   from database → backend API → UI. If the API does not exist, build it or hide the feature.
2. **auth module owns profiles.** The `profiles` table in the auth module (schema `auth`) is the single
   source of truth. Do not build features on the bride or groom module tables.
3. **Opposite-side discovery comes from the database.** A bride sees grooms and a groom sees brides
   because of profile type and preferences in the DB, never a frontend `if/else`.
4. **Design is fixed.** Keep the premium soft-pink look. The sign-in screen palette is the reference for
   the whole app, and mockups are matched exactly, not approximated.
5. **Authorization is server-side.** Frontend route gating is UX only. Every endpoint checks identity,
   ownership and scope itself and never trusts ids sent in the request body.
6. **Production runs behind Cloudflare.** Follow the development rules in
   [ai/guardrails/06_CLOUDFLARE.md](ai/guardrails/06_CLOUDFLARE.md) for client IP, caching headers, request duration,
   uploads, WebSockets, webhooks, cookies and CORS.
7. **No hardcoded hosts, ports or secrets.** Everything environment-specific comes from env variables,
   and every new variable is added to the matching `.env.example` (`backend/.env.example` for the
   backend) and to
   [ai/guardrails/07_ENVIRONMENTS_AND_CONFIG.md](ai/guardrails/07_ENVIRONMENTS_AND_CONFIG.md).
8. **Schema changes go through Alembic.** Migrations are idempotent and reversible.
9. **Never commit secrets or member media.** `.env`, keys, `media/` and `uploads/` stay out of git.
10. **Verify, do not claim.** A task is done only when the checks in
    [ai/guardrails/04_TESTING_AND_QA.md](ai/guardrails/04_TESTING_AND_QA.md) have been run and the result is shown,
    including a real browser check for anything visible in the UI.

## Git - commit after every verified step

1. Commit only after the checks for that step have passed. Never commit broken or unverified work.
2. Stage only the files you changed for the task (`git add <files>`), not `git add -A`. The working
   tree may hold other uncommitted work that is not yours to commit.
3. Commit message format: `M<module>: <what changed>`, for example `M06: interest withdraw endpoint`.
   For work outside a module use `docs:`, `fix:` or `chore:` as the prefix.
4. `apps/web` is an ordinary folder in this repository (it was merged in with its history on
   2026-11-29). One commit can cover backend and frontend.
5. Never commit `.env` files, keys, `media/`, `uploads/`, `node_modules/` or virtual environments.
   Check `git status` before committing.
6. Do not push, force-push, rebase, reset or delete branches unless the project owner asks.
7. List the commit hashes in the final report.

## Writing style

Use the plain hyphen `-` everywhere: UI text, messages, comments and docs. Never type the em dash
character (U+2014). `apps/web` was swept clean of it; keep it that way.

## Definition of done

- [ ] Works end to end against the real database, with no mock data left on the touched pages
- [ ] Backend tests and the relevant smoke script pass
- [ ] `npx tsc --noEmit`, `npm run lint` (no new problems), `npm test` and `npm run build` pass in `apps/web`
- [ ] Checked in the browser as bride, as groom and, where relevant, as admin, on desktop and mobile width
- [ ] Security checklist in [ai/guardrails/05_SECURITY.md](ai/guardrails/05_SECURITY.md) reviewed for new endpoints
- [ ] Docs updated: `.env.example`, [ai/guardrails/REVIEW_AND_PLAN.md](ai/guardrails/REVIEW_AND_PLAN.md) status, and any doc the change makes wrong
- [ ] Changes committed in each repository touched, following the Git rules above
- [ ] Final report lists files changed, test output, and anything left out of scope
