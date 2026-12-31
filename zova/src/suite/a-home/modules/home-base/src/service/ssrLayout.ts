import { BeanBase } from 'zova';
import { Service } from 'zova-module-a-bean';
import { getBodyReadyObserverScript } from 'zova-module-a-ssr';

export interface IServiceSsrLayoutOptions {
  layout?: 'web' | 'admin';
  bodyReadyObserver?: boolean;
  sidebarWidth?: number;
  sidebarBreakpoint?: number;
  sidebarLeftOpenPCCapability?: boolean;
  sidebarLeftOpenPCFallback?: boolean;
}

@Service()
export class ServiceSsrLayout extends BeanBase {
  options?: IServiceSsrLayoutOptions;

  protected async __init__(options?: IServiceSsrLayoutOptions) {
    this.options = options;
    // ssr theme
    if (process.env.SERVER) {
      this.ctx.meta.$ssr.context.onRendered((err?: Error) => {
        if (err) return;
        if (!this.$ssr.profileOptions.useCookie) {
          // Apply the final browser-selected theme from the SSR dual markers as early as possible.
          this.ctx.meta.$ssr.context._meta.bodyTags += `<script id="__prefersColorSchemeDarkJS">
            document.body.setAttribute('data-theme', window.ssr_local_themename);
            document.body.classList.toggle('dark', window.ssr_themedark_data === 'dark');
            document.querySelector('#__prefersColorSchemeDarkJS').remove();
          </script>`.replaceAll('\n', '');
        }
        if (this.options?.bodyReadyObserver) {
          this.ctx.meta.$ssr.context.__qMetaList.push({
            bodyStyle: { display: 'none' },
          });
          this.ctx.meta.$ssr.context._meta.bodyTags +=
            `<script id="__leftDrawerOpenJS">
  ${this.options?.sidebarLeftOpenPCCapability ? this._getJsHandlerSidebar() : ''}
  ${this._getJsHandlerPageContainer()}
  window.ssr_body_ready_handler=__targets=>{
    ${this.options?.sidebarLeftOpenPCCapability ? 'window.ssr_body_ready_handler_sidebar(__targets);' : ''}
    window.ssr_body_ready_handler_pageContainer(__targets);
  };
  window.ssr_body_ready_condition=()=>{
            const __domDrawerContainer=document.querySelector('${this.options?.layout === 'admin' ? '[data-admin-layout]' : '#q-app>.drawer'}');
            const __domPageContainer=document.querySelector('${this.options?.layout === 'admin' ? '[data-admin-page-container]' : '#q-app>.drawer>.drawer-content'}');
            ${this.options?.sidebarLeftOpenPCCapability ? `const __domDrawer=document.querySelector('${this.options?.layout === 'admin' ? '[data-admin-sidebar]' : '#q-app>.drawer>.drawer-side'}');` : ''}
            return __domDrawerContainer&&__domPageContainer${this.options?.sidebarLeftOpenPCCapability ? '&&__domDrawer' : ''}?{
      drawerContainer:__domDrawerContainer,
      pageContainer:__domPageContainer,
      ${this.options?.sidebarLeftOpenPCCapability ? 'drawer:__domDrawer,' : ''}
    }:undefined;
  };
  window.ssr_body_ready_callback=__targets=>{
    try{
      window.ssr_body_ready_handler(__targets);
    }finally{
      document.querySelector('#__leftDrawerOpenJS')?.remove();
    }
  };
</script>`.replaceAll('\n', '') + getBodyReadyObserverScript();
        }
      });
    }
  }

  private _getJsHandlerPageContainer() {
    return `window.ssr_body_ready_handler_pageContainer=()=>{
  };`;
  }

  private _getJsHandlerSidebar() {
    const layoutClass = this.options?.layout === 'admin' ? 'admin-layout-open' : 'drawer-open';
    const width =
      this.options?.sidebarWidth !== undefined
        ? `__domDrawer.style.width='${this.options.sidebarWidth}px';`
        : '';
    const adminState =
      this.options?.layout === 'admin'
        ? `__domDrawer.setAttribute('data-sidebar-open', __leftDrawerOpen?'true':'false');
       const __domSidebarMenu=__domDrawer.querySelector('[data-sidebar-collapsed]');
       if(__domSidebarMenu)__domSidebarMenu.setAttribute('data-sidebar-collapsed', __leftDrawerOpen?'false':'true');
       const __domSidebarCollapse=__domDrawer.querySelector('.admin-sidebar-collapse');
       if(__domSidebarCollapse)__domSidebarCollapse.style.display=__leftDrawerOpen?'':'none';
       const __domSidebarExpand=__domDrawerContainer.querySelector('.admin-sidebar-expand');
       if(__domSidebarExpand)__domSidebarExpand.style.display=__leftDrawerOpen?'none':'';`
        : '';
    const openStyle =
      this.options?.layout === 'admin'
        ? `if(__leftDrawerOpen){${width}}`
        : `if(__leftDrawerOpen){__domDrawer.style.transform='translateX(0px)';${width}}`;
    return `window.ssr_body_ready_handler_sidebar=__targets=>{
      const __belowBreakpoint=document.documentElement.clientWidth <= ${this.options?.sidebarBreakpoint};
      let __leftDrawerOpen;
      if(__belowBreakpoint){
        __leftDrawerOpen=false;
      }else{
        const __leftDrawerOpenPC=window.ssr_load_local('sidebarLeftOpenPC');
        __leftDrawerOpen=__leftDrawerOpenPC!==undefined?__leftDrawerOpenPC:${this.options?.sidebarLeftOpenPCFallback ?? false};
      }
       const __domDrawerContainer=__targets?.drawerContainer;
       const __domDrawer=__targets?.drawer;
       if(!__domDrawerContainer||!__domDrawer)return;
       ${adminState}
       __domDrawerContainer.classList.toggle('${layoutClass}', __leftDrawerOpen);
       ${openStyle}
    };`;
  }
}
