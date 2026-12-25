import type { ZovaConfigEnv } from 'zova';

import { BeanControllerPageBase } from 'zova';
import { Controller } from 'zova-module-a-bean';
import { ZCopy } from 'zova-module-basic-copy';
import { ZPage } from 'zova-module-home-base';

import { getMcpResource } from '../../lib/mcpResource.ts';

const skillsUrl = 'https://github.com/cabloy/cabloy/tree/main/repo-client-governance/skills/';

function normalizeToken(value: string | undefined, fallback: string) {
  const normalized = (value ?? '')
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return normalized || fallback;
}

function getConnectionName(env: ZovaConfigEnv) {
  return [
    normalizeToken(env.APP_NAME, 'cabloy'),
    normalizeToken(env.SITE_ID, 'default'),
    normalizeToken(env.META_MODE, 'development'),
  ].join('_');
}

@Controller()
export class ControllerPageQuickStart extends BeanControllerPageBase {
  protected render() {
    const connectionName = getConnectionName(this.sys.env);
    const resource = getMcpResource(this.sys.env);
    const ready = this.$ssr.isRuntimeSsrHydrated;
    let firstPrompt = this.scope.locale.McpQuickStartPrompt1(skillsUrl, connectionName, resource);
    if (ready) {
      // The fallback timezone comes from the browser, not the SSR server.
      const { current, tz } = this.app.meta.locale;
      firstPrompt += `\n   - Headers: { "x-vona-locale" = ${JSON.stringify(current)}, "x-vona-tz" = ${JSON.stringify(tz)} }`;
    }
    const thirdPrompt = this.scope.locale.McpQuickStartPrompt3(connectionName);
    const troubleshootingCommand =
      this.scope.locale.McpQuickStartTroubleshootingCommand(connectionName);
    return (
      <ZPage>
        <section data-testid="mcp-quick-start" class="mx-auto max-w-4xl space-y-6 p-6">
          <div>
            <h1 class="text-3xl font-semibold">{this.scope.locale.McpQuickStart()}</h1>
            <p class="mt-2 text-base-content/70">{this.scope.locale.McpQuickStartIntro()}</p>
          </div>
          <div class="space-y-4">
            <article
              data-testid="mcp-quick-start-card-1"
              class="card border border-base-300 bg-base-100 shadow-sm"
            >
              <div class="card-body gap-4">
                <h2 class="card-title">1. {this.scope.locale.McpQuickStartCard1()}</h2>
                <p>{this.scope.locale.McpQuickStartPromptHelp()}</p>
                <pre
                  data-testid="mcp-quick-start-prompt-1"
                  data-connection-name={connectionName}
                  data-mcp-resource={resource}
                  class="whitespace-pre-wrap break-words rounded-box bg-base-200 p-4 text-sm"
                >
                  <code>{firstPrompt}</code>
                </pre>
                <p class="text-sm text-base-content/70">
                  {this.scope.locale.McpQuickStartNameHelp()}
                </p>
                <div class="flex flex-wrap gap-2">
                  <ZCopy
                    data-testid="mcp-quick-start-copy-prompt-1"
                    mode="text"
                    text={firstPrompt}
                    label={this.scope.locale.McpQuickStartCopy()}
                    disabled={!ready}
                  />
                </div>
              </div>
            </article>
            <article
              data-testid="mcp-quick-start-card-2"
              class="card border border-base-300 bg-base-100 shadow-sm"
            >
              <div class="card-body">
                <h2 class="card-title">2. {this.scope.locale.McpQuickStartCard2()}</h2>
                <p>{this.scope.locale.McpQuickStartAuthorize()}</p>
              </div>
            </article>
            <article
              data-testid="mcp-quick-start-card-3"
              class="card border border-base-300 bg-base-100 shadow-sm"
            >
              <div class="card-body gap-4">
                <h2 class="card-title">3. {this.scope.locale.McpQuickStartCard3()}</h2>
                <pre
                  data-testid="mcp-quick-start-prompt-3"
                  class="whitespace-pre-wrap break-words rounded-box bg-base-200 p-4 text-sm"
                >
                  <code>{thirdPrompt}</code>
                </pre>
                <ZCopy
                  data-testid="mcp-quick-start-copy-prompt-3"
                  class="self-start"
                  mode="text"
                  text={thirdPrompt}
                  label={this.scope.locale.McpQuickStartCopy()}
                />
              </div>
            </article>
            <article
              data-testid="mcp-quick-start-card-4"
              class="card border border-base-300 bg-base-100 shadow-sm"
            >
              <div class="card-body gap-4">
                <h2 class="card-title">4. {this.scope.locale.McpQuickStartCard4()}</h2>
                <p>{this.scope.locale.McpQuickStartTroubleshooting()}</p>
                <pre
                  data-testid="mcp-quick-start-troubleshooting-command"
                  class="whitespace-pre-wrap break-words rounded-box bg-base-200 p-4 text-sm"
                >
                  <code>{troubleshootingCommand}</code>
                </pre>
                <ZCopy
                  data-testid="mcp-quick-start-copy-troubleshooting-command"
                  class="self-start"
                  mode="text"
                  text={troubleshootingCommand}
                  label={this.scope.locale.McpQuickStartCopyCommand()}
                />
              </div>
            </article>
          </div>
        </section>
      </ZPage>
    );
  }
}
