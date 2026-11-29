# 02 — Development workflow

Stage: Develop · Previous: [01_GETTING_STARTED.md](01_GETTING_STARTED.md) · Next: [03_CODING_STANDARDS.md](03_CODING_STANDARDS.md)

Work is delivered module by module, in the order set in
[REVIEW_AND_PLAN.md](REVIEW_AND_PLAN.md):

M01 Auth → M02 Profile → Seed data → M03 Dashboard → M04 Search → M05 Profile detail →
M06 Interests → M07 Shortlist → M08 Messaging → M09 Notifications → M10 Membership and payments →
M11 Admin → M12 Reports → M13 External services → M14 Security → final build.

## The loop every task follows

This is the same loop whether a person or a coding agent does the work. It is what
makes the project repeatable from the first module to production.

| Step | What happens | Output |
|---|---|---|
| 1. Scope | Pick the next module or task from the roadmap. Read its entries in `REVIEW_AND_PLAN.md` and the spec in `knowledge_base/`. | A short written scope: pages, endpoints, tables |
| 2. Inspect | Read the existing code for those pages and endpoints. List mock data, missing APIs and security gaps. | A gap list |
| 3. Backend first | Migration → model → repository → service → router → tests. | Endpoints that return real data |
| 4. Frontend | Typed API client in `lib/api/` → wire the page → remove the mock imports. | Pages reading only from the API |
| 5. Verify | Run every check in [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md). | Test output and screenshots |
| 6. Secure | Walk the endpoint checklist in [05_SECURITY.md](05_SECURITY.md). | Checklist result |
| 7. Document | Update `.env.example`, module status in `REVIEW_AND_PLAN.md`, and any doc the change makes wrong. | Docs that match the code |
| 8. Report | Write a delivery report: what changed, test output, limits, anything not done. | A report like [SEARCH_INTEREST_REPORT.md](SEARCH_INTEREST_REPORT.md) |

A step is not skipped because the previous one "looked fine". Step 5 is run, not assumed.

## Working with a coding agent

- Give the agent one module or one clearly bounded task at a time.
- The agent reads `AGENTS.md` first; the reading order and the definition of done are there.
- Ask for the delivery report at the end, with real command output, not a summary of intent.
- Results that are visible in the UI are checked in the browser as bride, as groom and as admin.
- Test data created during a task is cleaned up at the end of it.

## Git

- `apps/web` and `backend/` live in one repository, so one commit can cover both.
- One module or fix per branch. Commit messages name the module, for example `M06: interest withdraw endpoint`.
- Never commit `.env` files, keys, `media/`, `uploads/` or `node_modules/`.
- Commit after each verified step, so a working state can always be restored.

## When something is unclear

- A missing API is built, or the feature is hidden. It is never faked with static values.
- A conflict between a spec and the code is raised in the report, not silently resolved.
- An open choice is recorded as **Decision needed** in the relevant doc.
