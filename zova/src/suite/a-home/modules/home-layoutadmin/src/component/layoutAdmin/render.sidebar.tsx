import { BeanRenderBase, Use } from 'zova';
import { Render } from 'zova-module-a-bean';
import { ZButton } from 'zova-module-basic-button';

import { PanelLeftCloseIcon } from '@lucide/vue';

import type { RenderLayoutAdmin } from './render.tsx';

@Render()
export class RenderSidebar extends BeanRenderBase {
  @Use()
  $$r: RenderLayoutAdmin;

  public render() {
    const open = this.$$r.leftDrawerOpen;
    return (
      <div class="flex h-full min-h-screen w-full flex-col bg-muted/20" data-admin-sidebar-content>
        <div
          class="admin-sidebar-collapse flex h-14 shrink-0 items-center justify-end border-b border-border px-3"
          style={open ? undefined : { display: 'none' }}
        >
          <ZButton
            variant="ghost"
            size="icon"
            aria-label={this.scope.locale.CollapseSidebar()}
            title={this.scope.locale.CollapseSidebar()}
            onPerform={async () => {
              this.$$r.toggleLeftDrawer();
            }}
          >
            <PanelLeftCloseIcon class="size-4" aria-hidden="true" />
          </ZButton>
        </div>
        <div class="min-h-0 flex-1">{this.$$r.$$renderMenu.render(!open)}</div>
      </div>
    );
  }
}
