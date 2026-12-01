# Fullstack Introduction

Cabloy is a Node.js fullstack framework for AI-native vibe coding and spec-driven development, with agent-driven business automation through MCP.

## Shared architecture

Vona provides the backend framework and runtime. Zova provides the frontend framework and application layer. Suites and modules organize capabilities across Admin, Web, SSR, and SPA applications. Root scripts and CLI workflows connect these layers within each edition repository.

Cabloy Basic and Cabloy Start are complete, separate project baselines built on this architecture. They share the Vona + Zova engineering model but can differ in UI layer, frontend flavors, modules, SSR sites, and project assets. See [Editions Overview](/editions/overview) before choosing edition-specific commands or UI conventions.

## How Vona and Zova connect

### Vona integrated SSR

Zova builds the frontend application and SSR artifacts. In Vona integrated SSR, Vona consumes those artifacts to render the page, and the frontend hydrates it in the browser.

Zova standalone SSR is a separate development-server entry point for frontend work. Opening it directly does not verify the Vona integration path. See [Vona + Zova Integration](/fullstack/vona-zova-integration) and [SSR Overview](/frontend/ssr-overview) for the two layers in more detail.

### Bidirectional contract loop

Type information moves in both directions, with a different source of truth on each side:

- **Backend to frontend:** Vona emits OpenAPI contracts that Zova uses to generate SDKs and schema-aware helpers.
- **Frontend to backend:** Zova generates metadata and types for routes, components, and icons that backend tooling and type hints can consume.

The [Contract Loop Playbook](/fullstack/contract-loop-playbook) explains the generation, handoff, and verification steps for each direction, including recovery when generated output or local dependencies are stale.

## AI Native

Cabloy supports both developing with AI and adding AI capabilities to your application:

- <a id="how-spec-driven-delivery-fits"></a>**[AI Spec-Driven Development](/ai/ai-spec-driven-development):** Turn confirmed product intent into bounded work with acceptance criteria and verification evidence. The contract loop keeps Vona and Zova aligned; it does not replace product approval or acceptance.
- **[AI Developer Resources](/ai/introduction):** Find repository guidance, Skills, CLI commands, and implementation playbooks for coding agents.
- <a id="mcp-business-automation"></a>**[MCP Integration](/mcp/mcp-guide):** Let authorized external AI clients call selected Vona Controller Actions as tools that reuse existing contracts and authorization.
- **[AI SDK, Agents & Chat](/backend/ai-guide):** Configure models, generate text with AI Scenes, run bounded Agents, or use built-in private Chat without an MCP connection.

## Technology layers

- **Backend:** Vona uses Koa, Knex, Redis, and database drivers.
- **Frontend:** Zova uses Vue, Vite, Quasar tooling, and TanStack libraries. Quasar is part of the engineering toolchain, not the edition UI component library.
- **Edition UI:** Cabloy Basic uses DaisyUI + Tailwind CSS; Cabloy Start uses Vuetify.

For exact versions, inspect `vona/package.json` and `zova/package.json` in the active edition checkout.

## Continue reading

- **Explore the framework's origins:** [CabloyJS Development History](/fullstack/development-history).
- **Start a project:** [choose an edition](/editions/overview#choosing-an-edition), then follow the [Fullstack Quickstart](/fullstack/quickstart).
- **Build a feature:** use the [Fullstack Tutorials](/fullstack/tutorials-overview) and [Fullstack CLI](/fullstack/cli).
- **Design schema-driven UI:** see the [Semantic Presentation Contract](/fullstack/semantic-presentation-contract) for choosing how to present information based on who uses the page and what they need to do.
- **Work with AI coding agents:** see [AI Developer Resources](/ai/introduction) for repository guidance and Skills.
