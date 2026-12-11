# Fullstack Quickstart

This guide explains the fastest way to start a Cabloy fullstack project.

## 1. Prerequisites

Before creating a new Cabloy project, make sure your environment has:

| Name         | Version     |
| ------------ | ----------- |
| `pnpm`       | `>=12.14.0` |
| `Node.js`    | `>=24.11.0` |
| `Redis`      | `>=7.2.6`   |
| `SQLite3`    | `Built-in`  |
| `MySQL`      | `>=8`       |
| `PostgreSQL` | `>=16`      |

- `Redis`: required for every workflow. It powers queue, schedule, startup, broadcast, caching, two-layer cache, and redlock, and it must be running and reachable at the configured endpoint before `npm run dev` or `npm run db:reset`. The development default is `127.0.0.1:6379` without a password. On Windows, Redis has no official build; see [Redis Guide](/backend/redis-guide#redis-on-windows) for Docker, WSL2, and native-port options.
- `SQLite3`: the default development database client. If you use `better-sqlite3`, set up `node-gyp` before installing dependencies.
- `MySQL` and `PostgreSQL`: only required if you change `DATABASE_DEFAULT_CLIENT`; the default development setup does not use them.

## 2. Create a new project

```bash
npm create cabloy@latest my-cabloy-app
```

Replace `my-cabloy-app` with the name of the directory you want to create in your current directory. If you omit the project name, `create-cabloy` prompts for it interactively.

The generated project includes `repo-agent-governance/` plus committed adapters for Claude Code, Codex, and Cursor. This path creates a Cabloy Basic project baseline. Open it in a supported coding agent and start with the project-specific guidance; regenerate adapters from the canonical governance source rather than editing generated files directly.

`npm create cabloy@latest` automatically runs `npm run init` after creating the project. If you later need to reinstall the project's frontend and backend dependencies, you can run `npm run init` directly.

### Cabloy Start

Cabloy Start is the public MIT-licensed edition maintained in its own repository. Instead of `npm create cabloy`, clone its public repository directly and run `npm run init`. Then use the frontend commands provided by that edition. Do not assume the Cabloy Basic flavor names apply to Cabloy Start.

For the Start onboarding distinction, read [Cabloy Editions: Cabloy Start](/editions/overview#cabloy-start).

If you are not sure which edition you are using or which one to choose, read [Cabloy Editions](/editions/overview).

### pnpm 12 supply-chain protection note

`pnpm` 12 enables the `minimumReleaseAge` supply-chain protection by default. Newly published packages may be blocked for a short time window before `pnpm` allows installation.

This matters for `npm create cabloy@latest` because the command downloads Cabloy from npm and then automatically runs `npm run init`. If your environment blocks newly published packages during that flow, temporarily set `pnpm_config_minimum_release_age=0` for the current shell session and rerun the command.

#### Windows PowerShell

```powershell
$env:pnpm_config_minimum_release_age = "0"
npm create cabloy@latest my-cabloy-app
```

#### Windows Command Prompt

```cmd
set pnpm_config_minimum_release_age=0 && npm create cabloy@latest my-cabloy-app
```

#### macOS / Linux

```bash
pnpm_config_minimum_release_age=0 npm create cabloy@latest my-cabloy-app
```

## 3. Start Vona integrated SSR

Before the first start, run the root command below to prepare the development databases and seed data:

```bash
npm run db:reset
```

`npm run db:reset` is destructive: it clears application-owned Redis prefixes and drops and recreates the managed development databases, then runs migrations, initialization, and seeds. Use it only when you intend to reset those resources. Do not run it while a development server is using the same databases and Redis namespace.

Then start the Vona server:

```bash
npm run dev
```

For subsequent starts, run `npm run dev` directly. It reuses existing databases and does not create or seed missing databases; if a required database is missing, run `npm run db:reset` explicitly before starting again.

In the Cabloy Basic default environment, Vona listens on `7102` and serves the following SSR sites:

| SSR Site       | URL                                   |
| -------------- | ------------------------------------- |
| Web            | http://localhost:7102/                |
| Admin          | http://localhost:7102/admin/          |
| Commerce-Web   | http://localhost:7102/commerce/       |
| Commerce-Admin | http://localhost:7102/commerce-admin/ |

## 4. Start Zova standalone SSR

Run one of the root CLI commands below to start the Zova development server. Zova standalone SSR is typically used for frontend development, hot reload, and isolated debugging:

```bash
npm run dev:zova:web             # http://localhost:9000/
npm run dev:zova:admin           # http://localhost:9000/admin/
npm run dev:zova:commerce:web    # http://localhost:9000/commerce/
npm run dev:zova:commerce:admin  # http://localhost:9000/commerce-admin/
```

In the Cabloy Basic default environment, the Zova development server listens on `9000`:

| SSR Site       | URL                                   |
| -------------- | ------------------------------------- |
| Web            | http://localhost:9000/                |
| Admin          | http://localhost:9000/admin/          |
| Commerce-Web   | http://localhost:9000/commerce/       |
| Commerce-Admin | http://localhost:9000/commerce-admin/ |

## 5. Vona integrated SSR and Zova standalone SSR

The two commands start different SSR entry points. Choose the one that matches the task:

| SSR entry               | Default port | Best for                                                                                 | What it validates                                                                                   |
| ----------------------- | ------------ | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Vona integrated SSR** | `7102`       | Fullstack development, site access, and browser acceptance                               | Vona API handling, SSR site matching, built artifact handoff, and the integrated HTTP response path |
| **Zova standalone SSR** | `9000`       | Frontend development, hot reload, isolated debugging, and page/route/hydration iteration | Zova SSR rendering and frontend behavior without proving the Vona integration boundary              |

Directly opening `9000` does not replace validation through Vona at `7102`. For acceptance or deployment-oriented checks, build the required SSR/REST artifacts, synchronize them with Vona, and access the site through Vona. For the request flows and guidance on choosing an entry, see [Vona Integrated SSR and Zova Standalone SSR](/fullstack/ssr-entry-modes).

## 6. Run with Docker Compose

Both Cabloy Basic and Cabloy Start support the same Docker Compose command flow. Run these commands from the repository for the edition you are using:

```bash
npm run build:docker
cd vona/docker-compose
sudo COMPOSE_BAKE=true docker-compose build
sudo docker-compose up
```

| SSR Site       | Url                              |
| -------------- | -------------------------------- |
| Web            | http://localhost/                |
| Admin          | http://localhost/admin/          |
| Commerce-Web   | http://localhost/commerce/       |
| Commerce-Admin | http://localhost/commerce-admin/ |

## 7. Upgrade an existing project

```bash
npm run upgrade
```

## 8. Next step: follow the quick start tutorials

If you want a beginner-friendly path that connects modules, CRUD, bidirectional contract sharing, and schema-driven workflows into one story, continue with:

- [Fullstack Quick Start Tutorials](/fullstack/tutorials-overview)

## 9. AI Spec-Driven Development

After the project is running, use **AI Spec-Driven Development** when AI-assisted work must move from confirmed product intent to traceable, evidence-backed delivery.

Cabloy implements this approach through **Traceable Spec Delivery**:

```text
PRD → SRS → WBS → ATP → Evidence
```

For suite-level work, describe the business capability you want to plan in Claude Code:

```text
/cabloy-spec-generation <business description>
```

Once a bounded WBS increment is approved, execute it with:

```text
/cabloy-spec-execution <WBS-ID>
```

These Skills guide planning, specialist implementation, verification, evidence, and progress handoff; they do not replace the suite records that own product, technical, delivery, acceptance, and evidence authority.

Start with [AI Spec-Driven Development](/ai/ai-spec-driven-development), then continue with [Generate a Cabloy Suite Specification](/ai/playbook-spec-generation) and [Execute an Approved Cabloy Specification Increment](/ai/playbook-spec-execution).
