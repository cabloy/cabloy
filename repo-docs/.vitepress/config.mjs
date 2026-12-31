import { defineConfig } from 'vitepress';

const editionsItems = [{ text: 'Overview', link: '/editions/overview' }];

const aiOverview = { text: 'Overview', link: '/ai/' };
const aiSpecDevelopment = {
  text: 'AI Spec-Driven Development',
  link: '/ai/ai-spec-driven-development',
};
const aiDeveloperResources = { text: 'Developer Resources', link: '/ai/introduction' };
const aiMcpIntegration = { text: 'MCP Integration', link: '/mcp/mcp-guide' };
const aiSdkGuide = { text: 'AI SDK, Agents & Chat', link: '/ai/ai-guide' };

const aiSidebar = [
  {
    text: 'AI Native',
    items: [
      aiOverview,
      {
        text: aiSpecDevelopment.text,
        collapsed: true,
        items: [
          { text: 'Overview', link: aiSpecDevelopment.link },
          { text: 'Generate a Cabloy Suite Specification', link: '/ai/playbook-spec-generation' },
          {
            text: 'Execute an Approved Cabloy Specification Increment',
            link: '/ai/playbook-spec-execution',
          },
        ],
      },
      {
        text: aiDeveloperResources.text,
        collapsed: true,
        items: [
          { text: 'Introduction', link: aiDeveloperResources.link },
          {
            text: 'Repository Guidance, Skills & CLI',
            collapsed: true,
            items: [
              { text: 'Repo Guidance', link: '/ai/repo-guidance' },
              { text: 'Agent Governance', link: '/ai/agent-governance' },
              { text: 'Skills', link: '/ai/skills' },
              { text: 'Docs / Skills Mapping', link: '/ai/docs-skills-rules-mapping' },
              { text: 'CLI to Skill Map', link: '/ai/cli-to-skill-map' },
              { text: 'Future Skill Roadmap', link: '/ai/future-skill-roadmap' },
              { text: 'CLI for Agents', link: '/ai/cli-for-agents' },
              { text: 'Rules and Config', link: '/ai/rules-and-config' },
            ],
          },
          {
            text: 'Implementation Playbooks',
            collapsed: true,
            items: [
              { text: 'Backend Module', link: '/ai/playbook-backend-module' },
              { text: 'Frontend Page', link: '/ai/playbook-frontend-page' },
              { text: 'Contract Regeneration', link: '/ai/playbook-contract-regeneration' },
              { text: 'Module Removal', link: '/ai/playbook-module-removal' },
              { text: 'Metadata Refresh', link: '/ai/playbook-metadata-refresh' },
            ],
          },
          {
            text: 'Architecture Rules',
            collapsed: true,
            items: [
              { text: 'Class Placement Rule', link: '/ai/class-placement-rule' },
              { text: 'Global Bean Lookup', link: '/ai/global-bean-lookup' },
              { text: 'Virtual Decorator Guidance', link: '/ai/virtual-decorator-guidance' },
            ],
          },
          {
            text: 'Editions & Verification',
            collapsed: true,
            items: [
              { text: 'Edition Consistency Checklist', link: '/ai/edition-consistency-checklist' },
              { text: 'Verification', link: '/ai/verification' },
            ],
          },
          {
            text: 'Authoring',
            collapsed: true,
            items: [
              { text: 'Technical Blog Authoring', link: '/ai/playbook-technical-blog-authoring' },
            ],
          },
        ],
      },
      {
        text: aiMcpIntegration.text,
        collapsed: true,
        items: [
          { text: 'MCP Integration Guide', link: aiMcpIntegration.link },
          { text: 'MCP Browser Authorization', link: '/mcp/mcp-browser-authorization' },
          { text: 'Personal MCP Access Tokens', link: '/mcp/mcp-access-tokens' },
          { text: 'Connected-client Query Guide', link: '/mcp/mcp-query-guide' },
          { text: 'MCP Controller Tools', link: '/mcp/mcp-controller-tools' },
          { text: 'Local MCP Test Catalog', link: '/mcp/mcp-commerce-local' },
        ],
      },
      {
        text: aiSdkGuide.text,
        collapsed: true,
        items: [
          { text: 'Introduction', link: aiSdkGuide.link },
          { text: 'Configure Providers & Models', link: '/ai/ai-providers-and-models' },
          { text: 'Generate Text with AI Scenes', link: '/ai/ai-scenes' },
          { text: 'Run a Tool-Enabled Agent', link: '/ai/ai-agents' },
          { text: 'Develop AI Fixtures for Business Modules', link: '/ai/ai-fixture-development' },
          { text: 'AI Fixture Module Checklist', link: '/ai/ai-fixture-module-checklist' },
          { text: 'Use Private Chat', link: '/ai/ai-private-chat' },
          { text: 'Use Controller Tools in Chat', link: '/ai/ai-chat-controller-tools' },
        ],
      },
    ],
  },
];

const fullstackGroups = [
  {
    text: 'Fullstack / Getting Started',
    items: [
      { text: 'Introduction', link: '/fullstack/introduction' },
      { text: 'Development History', link: '/fullstack/development-history' },
      { text: 'Quickstart', link: '/fullstack/quickstart' },
      { text: 'Suites and Modules', link: '/fullstack/suites-and-modules' },
    ],
  },
  {
    text: 'Fullstack / Deployment',
    items: [
      { text: 'Docker + Cloudflare Deployment', link: '/fullstack/deploy-cloudflare-docker' },
    ],
  },
  {
    text: 'Fullstack / Tutorials',
    items: [
      { text: 'Tutorials Overview', link: '/fullstack/tutorials-overview' },
      { text: 'Tutorial 1: First Module', link: '/fullstack/tutorial-1-first-module' },
      { text: 'Tutorial 2: First CRUD', link: '/fullstack/tutorial-2-first-crud' },
      {
        text: 'Tutorial 3: Frontend Metadata Sharing',
        link: '/fullstack/tutorial-3-frontend-metadata-sharing',
      },
      {
        text: 'Tutorial 4: Custom Form/Table Renderers for Level',
        link: '/fullstack/tutorial-4-custom-level-renderers',
      },
      {
        text: 'Tutorial 5: Backend Contract Sharing',
        link: '/fullstack/tutorial-5-backend-contract-sharing',
      },
      {
        text: 'Tutorial 6: One Contract Model, Four Uses',
        link: '/fullstack/tutorial-6-one-contract-four-uses',
      },
    ],
  },
  {
    text: 'Tooling & Workflow',
    items: [
      { text: 'CLI', link: '/fullstack/cli' },
      {
        text: 'Parallel Worktree Environment',
        link: '/fullstack/parallel-worktree-environment',
      },
      { text: 'VS Code Extensions', link: '/fullstack/vscode-extensions' },
    ],
  },
  {
    text: 'Architecture & Editions',
    items: [
      {
        text: 'Comparison with Other Frameworks',
        link: '/fullstack/comparison-with-other-frameworks',
      },
      { text: 'Framework Performance', link: '/fullstack/framework-performance' },
      { text: 'Vona + Zova Integration', link: '/fullstack/vona-zova-integration' },
      {
        text: 'Edition Collaboration Differences',
        link: '/fullstack/edition-collaboration-differences',
      },
    ],
  },
  {
    text: 'Contracts & Integration',
    items: [
      { text: 'Contract Loop Playbook', link: '/fullstack/contract-loop-playbook' },
      { text: 'Semantic Presentation Contract', link: '/fullstack/semantic-presentation-contract' },
      { text: 'Backend OpenAPI to Frontend SDK', link: '/fullstack/openapi-to-sdk' },
      {
        text: 'Frontend Metadata Back to Backend',
        link: '/fullstack/frontend-metadata-to-backend',
      },
    ],
  },
  {
    text: 'Metadata-Driven UI',
    items: [
      {
        text: 'Backend Metadata to Frontend Table Actions',
        link: '/fullstack/backend-metadata-to-frontend-table-actions',
      },
      {
        text: 'Backend Metadata to Frontend Table Actions Verify Playbook',
        link: '/fullstack/backend-metadata-to-frontend-table-actions-verify-playbook',
      },
      {
        text: 'Backend Metadata to Frontend Table Actions Debug Checklist',
        link: '/fullstack/backend-metadata-to-frontend-table-actions-debug-checklist',
      },
      {
        text: 'Backend Metadata to Frontend Table Actions Source Reading Map',
        link: '/fullstack/backend-metadata-to-frontend-table-actions-source-reading-map',
      },
    ],
  },
  {
    text: 'Resource & SSR Patterns',
    items: [
      { text: 'Vona Integrated SSR vs Zova Standalone SSR', link: '/fullstack/ssr-entry-modes' },
      { text: 'SSR Site and Flavor Setup', link: '/fullstack/ssr-site-and-flavor-setup' },
      {
        text: 'Admin Resource and Web Self-Service',
        link: '/fullstack/admin-resource-and-web-self-service',
      },
      {
        text: 'One-to-One Companion Resource',
        link: '/fullstack/one-to-one-companion-resource-guide',
      },
    ],
  },
  {
    text: 'Media & Payments',
    items: [
      { text: 'Fullstack Image Workflow', link: '/fullstack/image-workflow' },
      { text: 'Fullstack File Workflow', link: '/fullstack/file-workflow' },
      { text: 'A-Pay Payment Suite', link: '/fullstack/a-pay-payment-suite' },
      {
        text: 'Payment Provider Sandbox Configuration',
        link: '/fullstack/payment-sandbox-configuration',
      },
    ],
  },
];

const referenceGroups = [
  {
    text: 'Reference / Workflow Entry',
    items: [
      { text: 'Introduction', link: '/reference/introduction' },
      { text: 'Repo Scripts', link: '/reference/repo-scripts' },
      { text: 'CLI Reference', link: '/reference/cli-reference' },
      { text: 'Bean Scene Boilerplate Variants', link: '/reference/bean-scene-boilerplates' },
    ],
  },
  {
    text: 'Structure & Lookup',
    items: [
      { text: 'Package Map', link: '/reference/package-map' },
      { text: 'Backend Directory Structure', link: '/reference/backend-directory-structure' },
      { text: 'Frontend Directory Structure', link: '/reference/frontend-directory-structure' },
      { text: 'Glossary', link: '/reference/glossary' },
    ],
  },
];

const GA_MEASUREMENT_ID = 'G-2NYR9RGRL4'; // process.env.GA_MEASUREMENT_ID;
const gaHead = GA_MEASUREMENT_ID
  ? [
      [
        'script',
        {
          async: '',
          src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
        },
      ],
      [
        'script',
        {},
        `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_MEASUREMENT_ID}');`,
      ],
    ]
  : [];

export default defineConfig({
  title: 'Cabloy',
  description: 'Unified fullstack and AI-development documentation for the Cabloy monorepo',
  lang: 'en-US',
  base: '/',
  ignoreDeadLinks: [/^https?:\/\/localhost/],
  head: [['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }], ...gaHead],
  transformPageData(pageData) {
    if (!/^blogs\/[^/]+\/index\.md$/.test(pageData.relativePath)) return;

    const pageClass = [pageData.frontmatter.pageClass, 'cabloy-blogs-article']
      .filter(Boolean)
      .join(' ');
    return {
      frontmatter: {
        ...pageData.frontmatter,
        pageClass,
      },
    };
  },
  markdown: {
    lineNumbers: true,
  },
  themeConfig: {
    logo: {
      light: '/cabloy-mark.svg',
      dark: '/cabloy-mark-white.svg',
    },
    nav: [
      { text: 'Home', link: '/' },
      {
        text: 'Docs',
        items: [
          { text: 'Fullstack', link: '/fullstack/introduction', activeMatch: '^/fullstack/' },
          {
            text: 'Backend (Vona)',
            link: '/backend/introduction',
            activeMatch: '^/backend/',
          },
          { text: 'Frontend (Zova)', link: '/frontend/introduction', activeMatch: '^/frontend/' },
        ],
      },
      {
        text: 'AI Native',
        activeMatch: '^/(?:ai/|mcp/)',
        items: [aiOverview, aiSpecDevelopment, aiDeveloperResources, aiMcpIntegration, aiSdkGuide],
      },
      { text: 'Demo', link: '/demo' },
      { text: 'Blogs', link: '/blogs/', activeMatch: '^/blogs/' },
      { text: 'Editions', link: '/editions/overview', activeMatch: '^/editions/' },
      { text: 'Reference', link: '/reference/introduction', activeMatch: '^/reference/' },
      {
        component: 'GitHubRepositoriesNav',
        props: {
          repositories: [
            { text: 'github.com/cabloy/cabloy', link: 'https://github.com/cabloy/cabloy' },
            {
              text: 'github.com/cabloy/cabloy-start',
              link: 'https://github.com/cabloy/cabloy-start',
            },
          ],
        },
      },
    ],
    sidebar: {
      '/ai/': aiSidebar,
      '/mcp/': aiSidebar,
      '/fullstack/': fullstackGroups,
      '/backend/': [
        {
          text: 'Backend (Vona) / Getting Started',
          items: [
            { text: 'Introduction', link: '/backend/introduction' },
            { text: 'Foundation', link: '/backend/foundation' },
            { text: 'Module Dependencies', link: '/backend/module-dependencies' },
            { text: 'Backend Essentials', link: '/backend/backend-essentials' },
            { text: 'Quickstart', link: '/backend/quickstart' },
            {
              text: 'Backend Source Reading Roadmap',
              link: '/backend/backend-source-reading-roadmap',
            },
            { text: 'Vona Source Reading Map', link: '/backend/vona-source-reading-map' },
            {
              text: 'Backend Source Reading Verify Playbook',
              link: '/backend/backend-source-reading-verify-playbook',
            },
            {
              text: 'Backend Source Reading Debug Checklist',
              link: '/backend/backend-source-reading-debug-checklist',
            },
          ],
        },
        {
          text: 'Tooling & Runtime',
          items: [
            { text: 'CLI', link: '/backend/cli' },
            { text: 'Scripts', link: '/backend/scripts' },
            { text: 'Runtime and Flavors', link: '/backend/runtime-and-flavors' },
            { text: 'Config Guide', link: '/backend/config-guide' },
            { text: 'Backend Startup Guide', link: '/backend/startup-guide' },
            {
              text: 'Multi-Instance and Instance Resolution',
              link: '/backend/multi-instance-and-instance-resolution',
            },
          ],
        },
        {
          text: 'Security & Access',
          items: [
            { text: 'Auth Guide', link: '/backend/auth-guide' },
            {
              text: 'Terms of Service and Privacy Policy',
              link: '/backend/legal-publication-guide',
            },
            { text: 'Captcha Guide', link: '/backend/captcha-guide' },
            { text: 'Rate Limit Guide', link: '/backend/rate-limit-guide' },
            { text: 'Demonstration Mode Guide', link: '/backend/demonstration-mode-guide' },
            { text: 'User Access Guide', link: '/backend/user-access-guide' },
            { text: 'Shared RBAC Architecture', link: '/backend/shared-rbac-architecture' },
            { text: 'JWT Guide', link: '/backend/jwt-guide' },
            { text: 'Validation Guide', link: '/backend/validation-guide' },
          ],
        },
        {
          text: 'Application Basics',
          items: [
            { text: 'Menu Guide', link: '/backend/menu-guide' },
            { text: 'I18n Guide', link: '/backend/i18n-guide' },
            { text: 'Error Guide', link: '/backend/error-guide' },
            { text: 'Event Guide', link: '/backend/event-guide' },
            { text: 'Logger Guide', link: '/backend/logger-guide' },
            { text: 'Metrics Guide', link: '/backend/metrics-guide' },
            { text: 'Telemetry Guide', link: '/backend/telemetry-guide' },
            { text: 'Upload Guide', link: '/backend/upload-guide' },
            { text: 'Image Guide', link: '/backend/image-guide' },
            { text: 'File Guide', link: '/backend/file-guide' },
            { text: 'Markdown Guide', link: '/backend/markdown-guide' },
            { text: 'Mail Guide', link: '/backend/mail-guide' },
            { text: 'Serialization Guide', link: '/backend/serialization-guide' },
          ],
        },
        {
          text: 'Core Programming Model',
          items: [
            { text: 'AOP Overview', link: '/backend/aop-overview' },
            { text: 'Bean Scene Authoring', link: '/backend/bean-scene-authoring' },
            { text: 'Controller Guide', link: '/backend/controller-guide' },
            { text: 'Controller AOP Guide', link: '/backend/controller-aop-guide' },
            { text: 'Internal AOP Guide', link: '/backend/internal-aop-guide' },
            { text: 'External AOP Guide', link: '/backend/external-aop-guide' },
            { text: 'Service Guide', link: '/backend/service-guide' },
            { text: 'Model Guide', link: '/backend/model-guide' },
            { text: 'Entity Guide', link: '/backend/entity-guide' },
            { text: 'DTO Guide', link: '/backend/dto-guide' },
            {
              text: 'Backend Resource/Module Contract Chain',
              link: '/backend/backend-resource-module-contract-chain',
            },
          ],
        },
        {
          text: 'Data & CRUD',
          items: [
            { text: 'CRUD Workflow', link: '/backend/crud-workflow' },
            { text: 'Public Query Guide', link: '/backend/public-query-guide' },
            {
              text: 'Existing Resource Field Update',
              link: '/backend/resource-field-update',
            },
            { text: 'Migration and Changes', link: '/backend/migration-and-changes' },
            { text: 'Field Indexes', link: '/backend/field-indexes' },
            { text: 'ORM Guide', link: '/backend/orm-guide' },
            { text: 'ORM Configuration Guide', link: '/backend/orm-configuration-guide' },
            { text: 'ORM Select Guide', link: '/backend/orm-select-guide' },
            { text: 'ORM Mutation Guide', link: '/backend/orm-mutation-guide' },
            { text: 'ORM Aggregate and Group Guide', link: '/backend/orm-aggregate-group-guide' },
            { text: 'Relations Guide', link: '/backend/relations-guide' },
            { text: 'Master-Detail Workflow', link: '/backend/master-detail-workflow' },
            {
              text: 'Master-Detail Source Reading Map',
              link: '/backend/master-detail-source-reading-map',
            },
            { text: 'Transaction Guide', link: '/backend/transaction-guide' },
          ],
        },
        {
          text: 'Infrastructure & Distributed',
          items: [
            { text: 'Cache Guide', link: '/backend/cache-guide' },
            {
              text: 'Multi-Database and Datasource Guide',
              link: '/backend/multi-database-datasource',
            },
            { text: 'Sharding Guide', link: '/backend/sharding-guide' },
            { text: 'Dynamic Datasource Guide', link: '/backend/dynamic-datasource-guide' },
            { text: 'Redis Guide', link: '/backend/redis-guide' },
            { text: 'Queue Guide', link: '/backend/queue-guide' },
            { text: 'Election Guide', link: '/backend/election-guide' },
            { text: 'Schedule Guide', link: '/backend/schedule-guide' },
            { text: 'Status Guide', link: '/backend/status-guide' },
            { text: 'Worker Guide', link: '/backend/worker-guide' },
            { text: 'Broadcast Guide', link: '/backend/broadcast-guide' },
            { text: 'Web Socket Guide', link: '/backend/websocket-guide' },
            { text: 'Web Socket Usage Guide', link: '/backend/websocket-usage-guide' },
            { text: 'Web Socket Protocol Guide', link: '/backend/websocket-protocol-guide' },
            { text: 'Web Socket Call Flow', link: '/backend/websocket-call-flow' },
            { text: 'Redlock Guide', link: '/backend/redlock-guide' },
          ],
        },
        {
          text: 'API & Testing',
          items: [
            { text: 'OpenAPI Guide', link: '/backend/openapi-guide' },
            {
              text: 'Backend Contract Emission Specimen',
              link: '/backend/backend-contract-emission-specimen',
            },
            {
              text: 'Backend Contract Emission Source Reading Map',
              link: '/backend/backend-contract-emission-source-reading-map',
            },
            {
              text: 'Backend Contract Emission Output Inspection',
              link: '/backend/backend-contract-emission-output-inspection',
            },
            { text: 'DTO Infer and Generation', link: '/backend/dto-infer-generation' },
            { text: 'Unit Testing', link: '/backend/unit-testing' },
          ],
        },
      ],
      '/frontend/': [
        {
          text: 'Frontend (Zova) / Getting Started',
          items: [
            { text: 'Introduction', link: '/frontend/introduction' },
            { text: 'Quickstart', link: '/frontend/quickstart' },
            { text: 'Foundation', link: '/frontend/foundation' },
            {
              text: 'Reading Zova for Vue Developers',
              link: '/frontend/reading-zova-for-vue-developers',
            },
            {
              text: 'State Architecture for Vue Developers',
              link: '/frontend/state-architecture-for-vue-developers',
            },
            {
              text: 'Zova vs Vue 3 Comparison',
              link: '/frontend/zova-vs-vue3-comparison',
            },
            {
              text: 'Zova Reactivity Under the Hood',
              link: '/frontend/zova-reactivity-under-the-hood',
            },
            {
              text: 'Frontend Source Reading Roadmap',
              link: '/frontend/frontend-source-reading-roadmap',
            },
            {
              text: 'Zova Source Reading Map',
              link: '/frontend/zova-source-reading-map',
            },
          ],
        },
        {
          text: 'Architecture & Modules',
          items: [
            { text: 'IoC and Beans', link: '/frontend/ioc-and-beans' },
            { text: 'Bean Scene Authoring', link: '/frontend/bean-scene-authoring' },
            { text: 'Behavior Guide', link: '/frontend/behavior-guide' },
            { text: 'Modules and Suites', link: '/frontend/modules-and-suites' },
            { text: 'Module Scope', link: '/frontend/module-scope' },
            { text: 'Design Principles', link: '/frontend/design-principles' },
          ],
        },
        {
          text: 'Environment & Startup',
          items: [
            { text: 'Environment and Config Guide', link: '/frontend/environment-config-guide' },
            { text: 'App Startup Guide', link: '/frontend/app-startup-guide' },
            { text: 'Zova App Guide', link: '/frontend/zova-app-guide' },
            { text: 'Root Behaviors Guide', link: '/frontend/root-behaviors-guide' },
            { text: 'System Startup Guide', link: '/frontend/system-startup-guide' },
          ],
        },
        {
          text: 'Tooling',
          items: [
            { text: 'CLI', link: '/frontend/cli' },
            { text: 'Scripts', link: '/frontend/scripts' },
            { text: 'Writing Application E2E Tests', link: '/frontend/application-e2e-guide' },
            { text: 'Mock Guide', link: '/frontend/mock-guide' },
          ],
        },
        {
          text: 'Pages & Routing',
          items: [
            { text: 'Page Guide', link: '/frontend/page-guide' },
            { text: 'Page Query Guide', link: '/frontend/page-query-guide' },
            { text: 'Page Params Guide', link: '/frontend/page-params-guide' },
            { text: 'Zod Guide', link: '/frontend/zod-guide' },
            { text: 'Page Route Guide', link: '/frontend/page-route-guide' },
            { text: 'A-Router Guide', link: '/frontend/a-router-guide' },
            { text: 'Zova Router Under the Hood', link: '/frontend/zova-router-under-the-hood' },
            { text: 'Router View Hosts Guide', link: '/frontend/router-view-hosts-guide' },
            { text: 'Routed Dialog Guide', link: '/frontend/routed-dialog-guide' },
            { text: 'Router Tabs Introduction', link: '/frontend/router-tabs-introduction' },
            { text: 'Router Tabs Overview', link: '/frontend/router-tabs-overview' },
            { text: 'Router Tabs Mechanism', link: '/frontend/router-tabs-mechanism' },
            { text: 'Router Tabs vs Stack', link: '/frontend/router-tabs-vs-stack' },
            { text: 'Router Stack Guide', link: '/frontend/router-stack-guide' },
            { text: 'Page Meta Guide', link: '/frontend/page-meta-guide' },
            {
              text: 'Router Tabs Layout Integration',
              link: '/frontend/router-tabs-layout-integration',
            },
            {
              text: 'Router Tabs Route Meta Cookbook',
              link: '/frontend/router-tabs-route-meta-cookbook',
            },
            {
              text: 'Router Tabs Admin and Web Comparison',
              link: '/frontend/router-tabs-admin-web-comparison',
            },
            { text: 'Route Alias Guide', link: '/frontend/route-alias-guide' },
            { text: 'Navigation Guards Guide', link: '/frontend/navigation-guards-guide' },
          ],
        },
        {
          text: 'Components & UI',
          items: [
            { text: 'Component Guide', link: '/frontend/component-guide' },
            { text: 'App Modal Guide', link: '/frontend/app-modal-guide' },
            {
              text: 'Controller Load Boundary Guide',
              link: '/frontend/controller-boundary-guide',
            },
            { text: 'Form Guide', link: '/frontend/form-guide' },
            { text: 'Resource Picker Guide', link: '/frontend/resource-picker-guide' },
            { text: 'Form Layout Guide', link: '/frontend/form-layout-guide' },
            { text: 'Image Guide', link: '/frontend/image-guide' },
            { text: 'File Guide', link: '/frontend/file-guide' },
            { text: 'Markdown Guide', link: '/frontend/markdown-guide' },
            {
              text: 'Zova Form Under the Hood',
              link: '/frontend/zova-form-under-the-hood',
            },
            {
              text: 'Zova Form Source Reading Map',
              link: '/frontend/zova-form-source-reading-map',
            },
            {
              text: 'Form Scene to Page Meta',
              link: '/frontend/form-scene-to-page-meta-guide',
            },
            {
              text: 'Schema-Driven Field Effects',
              link: '/frontend/schema-driven-field-effects-guide',
            },
            {
              text: 'Permission, formScene, and Action Visibility',
              link: '/frontend/permission-formscene-action-visibility-guide',
            },
            { text: 'Table Guide', link: '/frontend/table-guide' },
            { text: 'Column Configuration Guide', link: '/frontend/column-configuration-guide' },
            { text: 'TableCell Authoring Cookbook', link: '/frontend/table-cell-cookbook' },
            {
              text: 'Table + Resource CRUD Cookbook',
              link: '/frontend/table-resource-crud-cookbook',
            },
            {
              text: 'Table Action Visibility & Permission Flow',
              link: '/frontend/table-action-visibility-permission-flow-guide',
            },
            {
              text: 'Zova Table Under the Hood',
              link: '/frontend/zova-table-under-the-hood',
            },
            {
              text: 'Zova Table Controller Render Deep Dive',
              link: '/frontend/zova-table-controller-render-supplement',
            },
            {
              text: 'Zova Table Source Reading Map',
              link: '/frontend/zova-table-source-reading-map',
            },
            { text: 'Component Props Guide', link: '/frontend/component-props-guide' },
            { text: 'Component v-model Guide', link: '/frontend/component-v-model-guide' },
            { text: 'Generic Component Guide', link: '/frontend/generic-component-guide' },
            { text: 'CSS-in-JS Guide', link: '/frontend/css-in-js-guide' },
            { text: 'Theme Guide', link: '/frontend/theme-guide' },
            { text: 'Icon Engine Guide', link: '/frontend/icon-engine-guide' },
          ],
        },
        {
          text: 'Data & State',
          items: [
            { text: 'Server Data', link: '/frontend/server-data' },
            { text: 'Fetch Interceptor Guide', link: '/frontend/fetch-interceptor-guide' },
            { text: 'API Guide', link: '/frontend/api-guide' },
            { text: 'OpenAPI Runtime Under the Hood', link: '/frontend/a-openapi-under-the-hood' },
            { text: 'Model Architecture', link: '/frontend/model-architecture' },
            { text: 'Model Runtime Under the Hood', link: '/frontend/a-model-under-the-hood' },
            {
              text: 'Resource Models & CRUD',
              items: [
                { text: 'Model State Guide', link: '/frontend/model-state-guide' },
                {
                  text: '`$useStateData` Best Practices',
                  link: '/frontend/use-state-data-best-practices',
                },
                {
                  text: 'Model Resource Owner Pattern',
                  link: '/frontend/model-resource-owner-pattern',
                },
                {
                  text: 'Rest Resource Under the Hood',
                  link: '/frontend/rest-resource-under-the-hood',
                },
                {
                  text: 'Rest Resource Source Reading Map',
                  link: '/frontend/rest-resource-source-reading-map',
                },
                {
                  text: 'Resource Entry Page Deep Dive',
                  link: '/frontend/resource-entry-page-deep-dive',
                },
                {
                  text: 'Resource List Page Deep Dive',
                  link: '/frontend/resource-list-page-deep-dive',
                },
                {
                  text: 'ModelResource Internals Deep Dive',
                  link: '/frontend/model-resource-internals-deep-dive',
                },
                {
                  text: 'Filter to Query to Select Data Flow',
                  link: '/frontend/filter-query-select-data-flow-guide',
                },
                {
                  text: 'Using ModelResource in Your Module',
                  link: '/frontend/model-resource-usage-guide',
                },
                {
                  text: 'Resource Model Best Practices and Anti-Patterns',
                  link: '/frontend/model-resource-best-practices',
                },
                {
                  text: 'Resource Model Cookbook',
                  link: '/frontend/model-resource-cookbook',
                },
              ],
            },
          ],
        },
        {
          text: 'API Contract & SDK',
          items: [
            { text: 'OpenAPI SDK Guide', link: '/frontend/openapi-sdk-guide' },
            {
              text: 'Generated Contract Consumption Specimen',
              link: '/frontend/generated-contract-consumption-specimen',
            },
            {
              text: 'Generated Contract Consumption: List Branch',
              link: '/frontend/generated-contract-consumption-list-branch',
            },
            {
              text: 'Generated Contract Consumption: Entry Branch',
              link: '/frontend/generated-contract-consumption-entry-branch',
            },
            {
              text: 'Generated Contract Consumption Verify Playbook',
              link: '/frontend/generated-contract-consumption-verify-playbook',
            },
            {
              text: 'Generated Contract Consumption Debug Checklist',
              link: '/frontend/generated-contract-consumption-debug-checklist',
            },
            { text: 'API Schema Guide', link: '/frontend/api-schema-guide' },
            { text: 'SDK Guide', link: '/frontend/sdk-guide' },
          ],
        },
        {
          text: 'SSR',
          items: [
            { text: 'SSR Architecture Overview', link: '/frontend/ssr-architecture-overview' },
            { text: 'SSR Build and Deploy Guide', link: '/frontend/ssr-build-deploy-guide' },
            { text: 'SSR Troubleshooting Guide', link: '/frontend/ssr-troubleshooting-guide' },
            { text: 'SSR Review Checklist', link: '/frontend/ssr-review-checklist' },
            { text: 'SSR Overview', link: '/frontend/ssr-overview' },
            { text: 'SSR Init Data', link: '/frontend/ssr-init-data' },
            { text: 'SSR ClientOnly', link: '/frontend/ssr-client-only' },
            { text: 'SSR SEO Meta', link: '/frontend/ssr-seo-meta' },
            { text: 'SSR Environment Variables', link: '/frontend/ssr-env' },
          ],
        },
      ],
      '/editions/': [
        {
          text: 'Editions',
          items: editionsItems,
        },
      ],
      '/reference/': referenceGroups,
    },
    search: {
      provider: 'local',
    },
    editLink: {
      pattern: 'https://github.com/cabloy/cabloy/edit/main/repo-docs/:path',
    },
    footer: {
      message: 'Released under the MIT License.',
      copyright: 'Copyright © 2016-present Cabloy',
    },
  },
});
