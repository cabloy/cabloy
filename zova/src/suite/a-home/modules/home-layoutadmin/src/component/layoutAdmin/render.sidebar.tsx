import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';

import type { RenderLayoutAdmin } from './render.tsx';

@Render()
export class RenderSidebar extends BeanRenderBase {
  @Use()
  $$r: RenderLayoutAdmin;

  public render() {
    return (
      <div class="h-full min-h-screen w-full bg-muted/20" data-admin-sidebar style={{ width: `${this.scope.config.layout.sidebar.width}px` }}>
        {this.$$r.$$renderMenu.render()}
      </div>
    );
  }
}
