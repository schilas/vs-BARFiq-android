---
name: code-review
description: Modular code, architecture, security, performance, AI safety, UX, accessibility, and test-suite review skill with selectable sub-modules. Use whenever the user asks for a code review, PR review, repo audit, or targeted audit of application security, cybersecurity/infra/supply chain, performance/scalability, code quality/maintainability, AI/LLM safety, WCAG accessibility, usability/UX, or test quality.
---
# code-review

Orchestrate targeted or multi-domain engineering reviews by loading only the specialized review sub-module(s) required for the request. Keep context lean and findings high-signal by delegating domain criteria and output formats to dedicated reference files.

## When to Use

- The user asks to review code, a diff, a PR, a UI component, a test suite, infra configs, or a repository.
- The user requests one or more specific review lenses: security, cybersecurity/infra, performance, code quality, AI/LLM safety, accessibility (a11y), usability/UX, or testing.
- The user asks for a full or pre-release audit across multiple engineering dimensions.

## Sub-Modules

Load ONLY the reference file(s) needed for the active scope via `skills:get_skill_resources` using the relative paths below. Loading unused modules wastes context and dilutes focus.

| Sub-module key | Relative path | Focus area | Common triggers |
| :--- | :--- | :--- | :--- |
| `security` | `references/security.md` | AppSec, OWASP Top 10, auth, injection, crypto, business logic | security, appsec, vulnerabilities, auth, OWASP |
| `cybersecurity` | `references/cybersecurity.md` | Dependencies, supply chain, secrets, Docker, IaC, CI/CD, threat model | cybersecurity, infra, supply chain, Dockerfile, Terraform, CI/CD, secrets |
| `performance` | `references/performance.md` | Complexity, DB/N+1, concurrency, memory, caching, payload, bundles | performance, slow, latency, scalability, profiling, N+1, memory |
| `code-quality` | `references/code-quality.md` | Correctness, readability, architecture, error handling, maintainability | code quality, maintainability, clean code, refactor, PR review, architecture |
| `ai-llm-safety` | `references/ai-llm-safety.md` | Prompt injection, insecure LLM output, agent agency, RAG isolation, cost DoS | AI safety, LLM, prompt injection, RAG, agent tools, guardrails |
| `accessibility` | `references/accessibility.md` | WCAG 2.2 AA, semantics, keyboard, ARIA, forms, contrast, zoom, motion | accessibility, a11y, WCAG, screen reader, keyboard nav, ARIA |
| `usability-ux` | `references/usability-ux.md` | Clarity, user flows, states, error recovery, microcopy, Nielsen heuristics, CLI/API DX | UX, usability, user flow, friction, microcopy, heuristics |
| `testing` | `references/testing.md` | Behavior coverage, assertion quality, flakiness, mocks, test pyramid | tests, testing, test suite, coverage, flaky tests, assertions, SDET |

## Steps

### 1. Resolve Scope

Determine which sub-module(s) to run before fetching any reference files:

- **Explicit selection:** If the user names one or more sections (for example, "security and performance only" or "run testing review"), select ONLY those sub-modules.
- **Full review:** If the user asks for "all sections", "full audit", or "every module", select all 8 sub-modules. Skip any module with zero relevant artifacts in the supplied code (for example, skipping `accessibility` on a backend SQL script) and note skipped modules in one line.
- **Unspecified general review:** If the user asks for a general review without naming sections, infer the minimal directly relevant set from the artifacts provided: application code or diff uses `code-quality` (add `security` if it handles auth, untrusted input, data access, or external requests; add `performance` if it touches queries, loops, or hot paths); UI components use `code-quality`, `accessibility`, and `usability-ux`; LLM, prompt, RAG, or agent code uses `ai-llm-safety` and `security`; Dockerfiles, CI/CD, IaC, or manifests use `cybersecurity`; test suites use `testing`. State the selected sub-modules in one line at the top so the user can adjust.

### 2. Load Selected Sub-Modules

Fetch ONLY the selected relative file path(s) in a single batched `skills:get_skill_resources` call. Follow each loaded file's exact scope, methodology, severity scale, and output format rather than relying on memory.

### 3. Context Gate

Check whether missing context would materially alter severity or priorities (such as traffic scale, auth boundary, target platform, prototype vs. production maturity, or compliance target):

- If sufficient context is available, proceed directly and state key assumptions in 1-2 lines.
- If critical context is missing, ask at most 3 concise questions total across all active sub-modules (never 3 per module) before running the review.

### 4. Execute the Review

Apply each loaded sub-module to the provided code, diff, or repository files:

- Anchor every finding to an exact location (file path and line/range, function, or symbol) with a minimal code excerpt.
- Separate verified defects from assumptions. Omit theoretical issues you cannot substantiate from the code.
- Provide concrete, copy-ready fixes (corrected code, config, markup, or test) rather than generic suggestions.
- Preserve each sub-module's required closing checklist and verdict line.

### 5. Format Output

**Single sub-module:** Output directly in that sub-module's exact format with no extra wrapper sections.

**Multiple sub-modules (2 or more):**

1. Start with an **Executive Summary** containing a compact table (Sub-module, Critical/High count, Verdict) and the top 3-5 highest-impact blockers across all sections.
2. Present each active sub-module in its own `##` section using that module's required format.
3. Deduplicate overlapping findings across lenses (for example, `security` vs. `cybersecurity` vs. `ai-llm-safety`, or `code-quality` vs. `testing`). Report each issue once under its primary sub-module and cross-reference briefly if needed.
4. End with one combined **Overall Verdict** and prioritized remediation order.

## Constraints

- Prioritize accuracy and evidence over finding count. Zero false positives is better than a padded list.
- Stay read-only unless the user explicitly asks to modify files.
- Never fabricate file paths, line numbers, CVE IDs, or benchmark figures. State explicitly when a version or CVE cannot be verified.
- Cap clarifying questions at 3 total per review request, even when running all 8 sub-modules.

## Verification

Before finalizing the response, check:

1. Only the requested or directly relevant sub-module reference file(s) were loaded and applied.
2. Every finding contains an exact location, concrete exploit/impact/failure scenario, and an actionable fix.
3. No findings are duplicated verbatim across sections in multi-module runs.
4. Each active sub-module includes its required summary and verdict line.
5. Every claim and code excerpt matches the supplied code with no invented details.

## Gotchas

- **Loading all files by default:** Never fetch all 8 reference files when the user asks for a single lens. Selective loading keeps token cost low and focus sharp.
- **Question overload in multi-module runs:** Each reference file allows up to 3 questions. Consolidate them to 3 total across the entire request.
- **Tests without code under test:** When running `testing`, coverage gaps are hard to detect from test files alone. Note the limitation or request the implementation under test.
- **Security boundary overlap:** Route in-code flaws to `security`, infrastructure/secrets/dependencies/CI to `cybersecurity`, and prompt/RAG/agent-tool risks to `ai-llm-safety`.
