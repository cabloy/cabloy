import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { RenderLocale } from 'zova-module-home-layoutweb';
import { RenderTheme } from 'zova-module-home-layoutweb';
import { RenderUser } from 'zova-module-home-layoutweb';

import { RenderContent } from './render.content.tsx';
import { RenderHeader } from './render.header.tsx';
import { RenderTabs } from './render.tabs.tsx';

@Render()
export class RenderLayoutWeb extends BeanRenderBase {
  @Use({ beanFullName: 'home-layoutweb.render.locale' })
  $$renderLocale: RenderLocale;

  @Use({ beanFullName: 'home-layoutweb.render.theme' })
  $$renderTheme: RenderTheme;

  @Use({ beanFullName: 'home-layoutweb.render.user' })
  $$renderUser: RenderUser;

  @Use()
  $$renderContent: RenderContent;

  @Use()
  $$renderTabs: RenderTabs;

  @Use()
  $$renderHeader: RenderHeader;

  public render() {
    return (
      <div class={['drawer', this.leftDrawerOpen ? 'drawer-open' : false]}>
        <input id="my-drawer-2" type="checkbox" class="drawer-toggle" />
        <div class="drawer-content">
          {this.$$renderHeader.render()}
          {this.$$renderContent.render()}
        </div>
      </div>
    );
  }
}
