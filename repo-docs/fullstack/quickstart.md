# Fullstack Quickstart

This guide explains the fastest way to start a Cabloy fullstack project.

## Create a project with AI

Open a coding assistant, use the following prompt for your edition to create a cabloy project. Not sure which edition to choose? See [Cabloy Editions](/editions/overview).

### Prompt for Cabloy Basic

```text
Follow https://cabloy.com/fullstack/quickstart.html to set up a Cabloy Basic project. Check and prepare the prerequisites first. Then propose the current directory as the parent directory and my-cabloy-app as the project name. Show me both values and the resulting absolute project path, and ask me to confirm or change either value. If I make a change, show me the updated path and ask for confirmation again. Do not create or initialize the project until I explicitly confirm the final name and location. After confirmation, follow the guide to create and initialize the project, start the local Vona integrated SSR server, verify that it responds, and give me the URL to open.
```

### Prompt for Cabloy Start

```text
Follow https://cabloy.com/fullstack/quickstart.html to set up a Cabloy Start project. Check and prepare the prerequisites first. Then propose the current directory as the parent directory and my-cabloy-start-app as the project name. Show me both values and the resulting absolute project path, and ask me to confirm or change either value. If I make a change, show me the updated path and ask for confirmation again. Do not create or initialize the project until I explicitly confirm the final name and location. After confirmation, follow the guide to create and initialize the project, start the local Vona integrated SSR server, verify that it responds, and give me the URL to open.
```

To set up the project manually, start with [Prerequisites](#_1-prerequisites) and then [Create a new project](#_2-create-a-new-project).

## Build a library management system with spec-driven development

Use the two prompts below to take a library management system from a feature list to a working application.

### Step 1. Generate the specification

Paste the following prompt to turn the feature list into requirements, implementation tasks, and acceptance criteria.

```text
/cabloy-spec-generation
I’d like to develop a library management system with the features outlined below. Please use this outline as a starting point to analyze the requirements and put together a practical plan.
1. Administrators
   - View, add, edit, and delete books.
   - View borrowing records for all users.
   - Review and approve requests to borrow or return books.
2. Regular users
   - Browse the book catalog and view book details on the website, including whether each book is available to borrow.
   - Request to borrow or return books.
   - Access My Loans from the account sidebar and the website’s navigation bar.
3. Business data
   - Books include a title, author, publication year, cover image, and description.
     - Support uploading and previewing cover images.
     - Support rich-text editing in Markdown for book descriptions.
     - Provide five book records as seed data.
   - Borrowing records track borrowing and return details, along with their review and approval information.
4. MCP and AI chat
   - Regular users can use MCP and AI chat to browse the book catalog, view book details, check their own borrowing records, and request to borrow or return books.
   - Administrators can use MCP and AI chat to view, add, edit, and delete books, view borrowing records for all users, and review and approve requests to borrow or return books.
```

AI also generates a Gantt chart and a burndown chart automatically, so you can [track development progress](/ai/playbook-spec-generation#track-development-progress) at any time.

### Step 2. Implement and verify the system

Send the following prompt to have your assistant carry out the development tasks.

```text
/cabloy-spec-execution-batch library management
```

Once the batch is complete, use `cabloy-spec-generation` to add or change requirements, then use `cabloy-spec-execution-batch` to start the next development iteration.

### Reference run with pi

The library management system above can also serve as a reference for AI-assisted fullstack development. When using Pi, install the `pi-subagents` plugin first so Pi can delegate implementation, review, and verification tasks to subagents:

```bash
pi install npm:pi-subagents
```

| Item                   | Value                  |
| ---------------------- | ---------------------- |
| Agent                  | `pi`                   |
| Model / effort         | `gpt-6.2-sol` (`high`) |
| Maximum context window | `300K` tokens          |
| Observed cost          | Approximately `$36`    |

This is an illustrative result for the library management example, not a guaranteed quote or a benchmark. Actual cost depends on the selected model and effort level, prompt and context size, retries, and the scope of implementation and verification. When comparing runs, record the same feature list, prompts, acceptance criteria, and verification scope.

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

### Cabloy Basic

```bash
npm create cabloy@latest my-cabloy-app
```

Replace `my-cabloy-app` with the name of the directory you want to create in your current directory. If you omit the project name, `create-cabloy` prompts for it interactively.

The generated Cabloy Basic project includes `repo-agent-governance/` and initializes the [generated agent adapters](/ai/agent-governance#canonical-source-and-generated-adapters). Open the project in your coding agent and start with the project-specific guidance. Regenerate adapters from the canonical governance source rather than editing generated files directly.

`npm create cabloy@latest` automatically runs `npm run init` after creating the project. If you later need to reinstall the project's frontend and backend dependencies, you can run `npm run init` directly.

### Cabloy Start

Cabloy Start is the public MIT-licensed edition maintained in its own repository. With Git installed, clone the repository instead of running `npm create cabloy`, then initialize the project from its root:

```bash
git clone https://github.com/cabloy/cabloy-start.git my-cabloy-start-app
cd my-cabloy-start-app
npm run init
```

For more about this edition, see [Cabloy Editions: Cabloy Start](/editions/overview#cabloy-start).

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

From the initialized project's root, run the command below before the first start to prepare the development databases and seed data:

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

Zova standalone SSR is typically used for frontend development, hot reload, and isolated debugging. The commands and URLs below are Cabloy Basic examples. In Cabloy Start, use the frontend commands listed in your project's root `package.json`.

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

For suite-level work, describe the business capability you want to plan:

```text
/cabloy-spec-generation <business description>
```

To implement and verify all remaining tasks, use its suite name.

```text
/cabloy-spec-execution-batch <Suite Name>
```

To execute a single approved task, use its work breakdown structure (WBS) ID.

```text
/cabloy-spec-execution-task <WBS-ID>
```

See the [library management example](#build-a-library-management-system-with-spec-driven-development) for both prompts in context.

Start with [AI Spec-Driven Development](/ai/ai-spec-driven-development), then continue with [Generate a Cabloy Suite Specification](/ai/playbook-spec-generation) and [Execute an Approved Cabloy Specification Increment](/ai/playbook-spec-execution).
