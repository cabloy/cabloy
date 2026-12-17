import { BeanControllerBase } from 'zova';
import { Controller } from 'zova-module-a-bean';

interface SitePage {
  label: 'Home' | 'Account' | 'Mcp' | 'AiChat';
  path: string;
}

interface SiteEntry {
  site: 'Web' | 'Admin' | 'CommerceWeb' | 'CommerceAdmin';
  basePath: string;
  pages: SitePage[];
}

const homePage: SitePage = { label: 'Home', path: '/' };
const basicPages: SitePage[] = [
  homePage,
  { label: 'Account', path: '/home/user/account' },
  { label: 'Mcp', path: '/cabloy/mcp/quickStart' },
  { label: 'AiChat', path: '/cabloy/ai/chat' },
];
const siteEntries: SiteEntry[] = [
  { site: 'Web', basePath: '', pages: basicPages },
  { site: 'Admin', basePath: '/admin', pages: basicPages },
  { site: 'CommerceWeb', basePath: '/commerce', pages: [homePage] },
  { site: 'CommerceAdmin', basePath: '/commerce-admin', pages: [homePage] },
];

@Controller()
export class ControllerSiteEntryTables extends BeanControllerBase {
  protected render() {
    const locale = this.scope.locale;
    const siteLabels = {
      Web: locale.SiteWeb(),
      Admin: locale.SiteAdmin(),
      CommerceWeb: locale.SiteCommerceWeb(),
      CommerceAdmin: locale.SiteCommerceAdmin(),
    };
    const groups = [
      { title: locale.VonaIntegratedSsr(), baseUrl: 'http://localhost:7102' },
      {
        title: locale.ZovaStandaloneSsr(),
        baseUrl: 'http://localhost:9000',
      },
    ];
    const pageLabels = {
      Home: locale.Home(),
      Account: locale.SiteAccount(),
      Mcp: locale.SiteMcp(),
      AiChat: locale.SiteAiChat(),
    };

    return (
      <div class="grid gap-6">
        {groups.map(group => (
          <section class="card border border-base-300 bg-base-100 shadow-sm">
            <div class="card-body gap-4">
              <h2 class="card-title">{group.title}</h2>
              <div class="grid gap-4 md:grid-cols-2">
                {siteEntries.map(entry => (
                  <section class="rounded-box border border-base-300 p-4">
                    <h3 class="mb-3 font-semibold">{siteLabels[entry.site]}</h3>
                    <ul class="space-y-2">
                      {entry.pages.map(page => {
                        const href = `${group.baseUrl}${entry.basePath}${page.path}`;
                        return (
                          <li>
                            <a
                              class="link-primary break-all no-underline"
                              href={href}
                              rel="noreferrer"
                            >
                              {pageLabels[page.label]}{' '}
                              <span class="text-base-content/60">({href})</span>
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          </section>
        ))}
      </div>
    );
  }
}
