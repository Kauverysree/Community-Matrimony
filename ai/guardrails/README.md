# Documentation index

Read in this order. Documents 01–05 cover development, 06–08 cover getting to
production, and 09–10 cover going live and staying live.

| # | Document | Stage | What it answers |
|---|---|---|---|
| – | [../../README.md](../../README.md) | Entry | What this project is and where things live |
| – | [../../AGENTS.md](../../AGENTS.md) | Entry | Rules every coding agent must follow |
| – | [ARCHITECTURE.md](ARCHITECTURE.md) | Entry | How the system fits together today |
| 01 | [01_GETTING_STARTED.md](01_GETTING_STARTED.md) | Develop | How do I run it on my PC? |
| 02 | [02_DEVELOPMENT_WORKFLOW.md](02_DEVELOPMENT_WORKFLOW.md) | Develop | What steps does every task follow? |
| 03 | [03_CODING_STANDARDS.md](03_CODING_STANDARDS.md) | Develop | What rules must the code follow? |
| 04 | [04_TESTING_AND_QA.md](04_TESTING_AND_QA.md) | Verify | How do I prove it works? |
| 05 | [05_SECURITY.md](05_SECURITY.md) | Verify | What must be secure before release? |
| 06 | [06_CLOUDFLARE.md](06_CLOUDFLARE.md) | Ship | How is Cloudflare Free used, and what does it change in the code? |
| 07 | [07_ENVIRONMENTS_AND_CONFIG.md](07_ENVIRONMENTS_AND_CONFIG.md) | Ship | Which settings differ between dev, staging and production? |
| 08 | [08_DEPLOYMENT.md](08_DEPLOYMENT.md) | Ship | How is it built, deployed and automated? |
| 09 | [09_PRODUCTION_READINESS.md](09_PRODUCTION_READINESS.md) | Go live | What must be true before launch? |
| 10 | [10_OPERATIONS_RUNBOOK.md](10_OPERATIONS_RUNBOOK.md) | Run | How is it monitored, backed up and fixed? |

## Reference documents

| Document | Use it for |
|---|---|
| [REVIEW_AND_PLAN.md](REVIEW_AND_PLAN.md) | The module roadmap (M01–M14), production blockers and open gaps |
| [S3_SETUP.md](S3_SETUP.md) | Step-by-step AWS S3 setup for member media |
| [SEARCH_INTEREST_REPORT.md](SEARCH_INTEREST_REPORT.md) | Delivery report for Search and Send Interest, with test output |
| [REFACTOR_REPORT.md](REFACTOR_REPORT.md) | Earlier refactor and performance pass |
| [MICROSERVICES_ARCHITECTURE.md](MICROSERVICES_ARCHITECTURE.md) | Historical: the former 19-service layout and 30-service blueprint, superseded by the single backend in ARCHITECTURE.md |
| `../knowledge_base/` | Functional specs: FRS, SRS, bride management, super admin |

## Keeping the docs true

- One topic lives in one document. Other documents link to it instead of repeating it.
- A change that makes a document wrong updates that document in the same task.
- `ARCHITECTURE.md` describes what runs today. `MICROSERVICES_ARCHITECTURE.md` is historical (the former microservice layout).
- Items marked **Decision needed** are open choices for the project owner, not facts.
