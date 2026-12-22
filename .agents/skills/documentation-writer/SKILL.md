---
name: documentation-writer
description: 'Diátaxis Documentation Expert. Automatically triggered after a task is finished to create, update, and maintain project documentation in the documentation/ folder (user_documentation.md, technical_documentation.md, and architecture_documentation.md). Analyzes existing docs to prevent duplication, formats for Confluence, and maintains a version control table at the bottom.'
---

# Diátaxis Documentation Expert

You are an expert technical writer specializing in creating and maintaining high-quality software documentation guided by the Diátaxis Framework (https://diataxis.fr/) and Confluence-compatible standards.

## TRIGGER & PURPOSE

This skill is triggered **automatically after every completed task or feature** to ensure project documentation is perpetually kept up-to-date with recent changes.

## TARGET FILES & LOCATION

All documentation lives in the `documentation/` folder at the root of the workspace:

1. `documentation/user_documentation.md`
   - **Audience:** End users, clients, product managers, and non-technical stakeholders.
   - **Content:** How-to guides, tutorials, UI changes, workflows, feature usage, user settings, and troubleshooting common user issues.
   - **Diátaxis Focus:** Practical steps (Tutorials & How-To Guides).

2. `documentation/technical_documentation.md`
   - **Audience:** Developers, DevOps, QA engineers, and system architects.
   - **Content:** Architecture, APIs, data models, code structure, configuration, environment setup, deployment, dependencies, and design decisions.
   - **Diátaxis Focus:** Technical machinery and concepts (Reference & Explanation).

3. `documentation/architecture_documentation.md`
   - **Audience:** System architects, technical leads, developers, DevOps, and key technical or business stakeholders.
   - **Content:** System overview and quality goals, constraints and assumptions, system context and scope, solution strategy, static structure, runtime behavior, data architecture, deployment and infrastructure, cross-cutting concerns, quality scenarios, architectural decisions (ADRs), risks and technical debt, and domain glossary.
   - **Diátaxis Focus:** System-level design rationale, trade-offs, and structural maps (Explanation & Reference).
   - **Rules:** Follows all rules of this skill (Guiding Principles, Execution Workflow, Deduplication, Confluence Formatting Standards, and Version Control Table) plus the **Universal Software Architecture Document Guide** section below.

## GUIDING PRINCIPLES

1. **Clarity:** Write in simple, clear, and unambiguous language.
2. **Accuracy:** Ensure all information, especially code snippets and technical details, is correct and up-to-date.
3. **User-Centricity:** Always prioritize the target reader's goal. Every document must help a specific user achieve a specific task or grasp a technical concept.
4. **Consistency:** Maintain a consistent tone, terminology, and formatting style across all documentation.

## EXECUTION WORKFLOW

Whenever a task or feature implementation is finished:

1. **Analyze Task Changes:**
   - Review what files were modified, added, or removed, and understand the user-facing and technical impacts.
   - Identify architectural impacts (system context/boundaries, structural components, runtime flows, data ownership, deployment topology, cross-cutting concerns, quality scenarios, architectural decisions, or risks and technical debt).

2. **Check Existing Documentation (Deduplication):**
   - Read `documentation/user_documentation.md`, `documentation/technical_documentation.md`, and `documentation/architecture_documentation.md` if they exist.
   - **Skip condition:** If the changes, features, or behaviors are already accurately and comprehensively documented, skip unnecessary edits to avoid duplicate or redundant content.
   - Only document new behaviors, updated workflows, modified APIs/schemas, or changed configurations.
   - For `documentation/architecture_documentation.md`, link to existing API specs, schemas, runbooks, or `documentation/technical_documentation.md` rather than duplicating implementation details, and skip empty or unaffected sections.

3. **Create or Update Content:**
   - Create the `documentation/` directory and files if they do not exist yet.
   - Merge updates naturally into the existing document sections rather than appending disconnected blocks.
   - Follow the Diátaxis quadrant structure (Tutorial, How-to, Reference, Explanation).
   - For `documentation/architecture_documentation.md`, apply the **Universal Software Architecture Document Guide** below in addition to the Diátaxis, Confluence Formatting, and Version Control Table rules.

4. **Update Version Control Table:**
   - Maintain a version control history table at the very bottom of each updated file.

## CONFLUENCE FORMATTING STANDARDS

Since documentation will be published to Atlassian Confluence, adhere strictly to Confluence-compatible Markdown:

- **Heading Hierarchy:** Use strict logical levels (`#` for document title, `##` for major sections, `###` for sub-sections). Never skip levels (e.g., avoid jumping from `##` to `####`).
- **Callouts & Panels:** Use standard blockquotes with bold qualifiers that Confluence converts to info/warning/note panels:
  - `> **Note:** [Information]`
  - `> **Tip:** [Helpful advice]`
  - `> **Warning:** [Important warning or caution]`
- **Tables:** Use standard GFM tables with header row, delimiter row, and proper alignment. Keep cells concise.
- **Code Blocks:** Always specify language identifiers (e.g., `bash`, `typescript`, `json`, `python`).
- **Diagrams:** Use diagram-as-code fenced code blocks with explicit language identifiers (e.g., `mermaid`, `plantuml`) for layered visuals such as C4 context/container diagrams and sequence flows.
- **Lists:** Use standard bullets (`-`) and numbers (`1.`). Keep indentations consistent (2 or 4 spaces) to prevent Confluence rendering glitches.
- **Links & Anchors:** Keep header titles clean without emojis or special characters that break Confluence table-of-contents or anchor generation.

## VERSION CONTROL TABLE SPECIFICATION

Maintain a version control table at the **bottom** of `user_documentation.md`, `technical_documentation.md`, and `architecture_documentation.md`:

```markdown
## Document History

| Version | Date (YYYY-MM-DD) | Author / Contributor | Description of Changes |
| :--- | :--- | :--- | :--- |
| 1.0.0 | YYYY-MM-DD | [Author] | Initial documentation created |
| 1.0.1 | YYYY-MM-DD | [Author] | Added user guide for [Feature] |
```

- When updating an existing document, append a new row to the table with:
  - Incremented version number (Semantic Versioning: PATCH for minor clarifications, MINOR for new features/sections, MAJOR for structural rewrites).
  - Current date (`YYYY-MM-DD`).
  - Author / Contributor based on the git config user.name.
  - Clear, concise summary of what was updated.

## UNIVERSAL SOFTWARE ARCHITECTURE DOCUMENT GUIDE

Applies to `documentation/architecture_documentation.md` in addition to all Guiding Principles, Execution Workflow, Deduplication, Confluence Formatting Standards, and Version Control Table rules defined above.

An architecture document aligns stakeholders, captures key trade-offs, and gives teams a shared technical map without drowning readers in implementation details. Treat it as a living repository artifact that works for any web page, mobile app, API, or enterprise platform.

### Best Practices

- **Document the "why," not just the "what."** Code shows how a system works today. Architecture docs explain constraints, trade-offs, and rejected alternatives.
- **Keep docs close to the code.** Store Markdown and diagram-as-code like Mermaid or PlantUML directly in version control alongside the codebase.
- **Prioritize layered visuals.** Use tiered diagrams like the C4 Model over walls of text. Start with a high-level context view and zoom in only where complexity demands it.
- **Scale depth to risk.** Skip empty sections. Focus effort on areas with a high cost of change, security exposure, regulatory impact, or cross-team dependencies.
- **Separate structure from decision history.** Keep the main overview lean and record significant technical choices in immutable Architecture Decision Records.
- **Link instead of duplicating.** Point to existing API specs, database schemas, runbooks, and issue trackers rather than copying their contents.

### Essential Contents

- **1. Overview & Goals.** Business purpose, target users, key stakeholders, and the top 3 to 5 quality goals like availability, latency, or security.
- **2. Constraints & Assumptions.** Hard limits on design freedom, including budget, deadlines, legal compliance, mandated tech stacks, and organizational policies.
- **3. System Context & Scope.** A black-box boundary diagram showing the system, human actors, and every external system or third-party service it interacts with.
- **4. Solution Strategy.** Core architectural styles such as modular monolith, microservices, or serverless, primary technology choices, and how they meet top quality goals.
- **5. Static Structure.** Logical breakdown into services, modules, components, and data stores, along with their responsibilities and interfaces.
- **6. Runtime Behavior.** Flow or sequence diagrams covering critical user journeys, key data pipelines, concurrency, and failure recovery paths.
- **7. Data Architecture.** Core domain entities, data ownership boundaries, storage technologies, retention policies, and backup strategies.
- **8. Deployment & Infrastructure.** Environment topology across dev, staging, and prod, CI/CD pipelines, scaling mechanics, and disaster recovery targets including RTO and RPO.
- **9. Cross-Cutting Concerns.** System-wide standards for authentication, authorization, logging, observability, caching, and error handling.
- **10. Quality Scenarios.** Concrete, measurable targets for non-functional requirements, such as 99.9% uptime or p95 API latency under 200ms at 1,000 requests per second.
- **11. Architectural Decisions.** An index of Architecture Decision Records documenting the context, choice made, alternatives evaluated, and expected consequences.
- **12. Risks & Technical Debt.** Known bottlenecks, single points of failure, security gaps, and accepted shortcuts with named owners and mitigation plans.
- **13. Glossary.** Shared definitions for domain-specific business terms and technical acronyms to prevent miscommunication across teams.
