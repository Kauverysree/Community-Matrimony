# Guardrail — no invented facts

Never claim something works, exists or passed without checking it.

The rules are kept in one place so they cannot drift apart. Read:

- [../../AGENTS.md](../../AGENTS.md)
- [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md)

## Steps

1. Read the code before describing it. Do not guess file names, endpoints or table columns.
2. No mock or invented business data in the product.
3. Report real command output. If a check was not run, say so.
4. Unknowns are written as "Decision needed" or "not confirmed", not filled in.
