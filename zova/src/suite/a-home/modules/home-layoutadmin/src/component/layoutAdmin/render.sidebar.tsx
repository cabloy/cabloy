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
      <div class="flex h-full min-h-screen w-full flex-col bg-muted/20" data-admin-sidebar data-sidebar-open={open ? 'true' : 'false'}>
        {open && (
          <div class="flex h-14 shrink-0 items-center justify-end border-b border-border px-3">
            <ZButton
              class="size-8 border-0 bg-transparent p-0 hover:bg-muted"
              aria-label={this.scope.locale.MoreActions()}
              title={this.scope.locale.MoreActions()}
              onPerform={async () => {
                this.$$r.toggleLeftDrawer();
              }}
            >
              <PanelLeftCloseIcon class="size-4" aria-hidden="true" />
            </ZButton>
          </div>
        )}
        <div class="min-h-0 flex-1">{this.$$r.$$renderMenu.render(!open)}</div>
      </div>
    );
  }
}
