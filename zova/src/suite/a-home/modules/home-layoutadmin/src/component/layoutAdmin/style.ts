import { BeanStyleBase } from 'zova';
import { Style } from 'zova-module-a-bean';

@Style()
export class StyleLayoutAdmin extends BeanStyleBase {
  cTab: string;
  cTabItems: string;
  cTabItemsMenu: string;
  cSidebarMenu: string;

  protected async __init__() {
    this.cSidebarMenu = this.$style({
      padding: '1rem',
      $nest: {
        '&[data-sidebar-collapsed="true"]': {
          alignItems: 'center',
          paddingInline: '0.25rem',
          paddingBlock: '0.75rem',
        },
        '&[data-sidebar-collapsed="true"] h2': {
          display: 'none',
        },
        '&[data-sidebar-collapsed="true"] a > div': {
          display: 'none',
        },
        '&[data-sidebar-collapsed="true"] a': {
          display: 'flex',
          width: '2.5rem',
          height: '2.5rem',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '0.375rem',
          padding: '0',
        },
        '&[data-sidebar-collapsed="true"] a > svg': {
          margin: '0',
        },
      },
    });
    this.cTabItems = this.$style({
      display: 'flex',
      alignItems: 'center',
      minWidth: 0,
      height: '48px',
      $nest: {
        '& .tab-items-viewport': { position: 'relative', minWidth: 0, flex: '1 1 0' },
        '& .tab-items-scroll': { overflowX: 'auto', scrollbarWidth: 'none' },
        '& .tab-items-scroll::-webkit-scrollbar': { display: 'none' },
        '& .tab-items-content': {
          display: 'flex',
          flexWrap: 'nowrap',
          width: 'max-content',
          minWidth: '100%',
        },
        '& .tab': { flexShrink: 0, height: '48px', gap: '4px' },
        '& .tab > svg': { flexShrink: 0 },
        '& .tab > div': { minWidth: 0 },
        '& .tab .tab-close': { top: '2px', right: '2px' },
        '& .tab-items-more': { flex: '0 0 40px', width: '40px', height: '40px', fontSize: '20px' },
        '&.is-compact .tab-items-content': { width: '100%' },
        '&.is-compact .tab': { minWidth: 0, maxWidth: '100%', paddingInline: '12px' },
        '&.is-compact .tab-close': { display: 'none' },
        '& .tab-items-viewport::before, & .tab-items-viewport::after': {
          content: '""',
          position: 'absolute',
          top: 0,
          bottom: 0,
          width: '16px',
          zIndex: 1,
          pointerEvents: 'none',
          opacity: 0,
        },
        '& .tab-items-viewport::before': {
          left: 0,
          background: 'linear-gradient(to right, var(--color-base-300), transparent)',
        },
        '& .tab-items-viewport::after': {
          right: 0,
          background: 'linear-gradient(to left, var(--color-base-300), transparent)',
        },
        '& .tab-items-viewport.has-start::before, & .tab-items-viewport.has-end::after': {
          opacity: 1,
        },
      },
    });
    this.cTabItemsMenu = this.$style({
      display: 'none',
      position: 'fixed',
      inset: 'auto',
      margin: 0,
      width: '22rem',
      maxWidth: 'calc(100vw - 16px)',
      maxHeight: 'calc(100dvh - 16px)',
      overflowY: 'auto',
      $nest: {
        '&:popover-open': { display: 'flex', flexDirection: 'column', gap: '4px' },
        '& .tab-items-select': {
          flex: '1 1 0',
          minWidth: 0,
          height: 'auto',
          minHeight: '40px',
          justifyContent: 'flex-start',
          textTransform: 'none',
          paddingBlock: '8px',
        },
        '& .tab-items-select svg': { flexShrink: 0 },
        '& .tab-items-label': {
          flex: '1 1 0',
          minWidth: 0,
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
          textAlign: 'start',
        },
      },
    });
    this.cTab = this.$style({
      fontSize: '1.0rem',
      $nest: {
        '&:hover .tab-close': {
          display: 'block',
        },
        '.tab-close': {
          position: 'absolute',
          top: '-6px',
          right: '-6px',
        },
      },
    });
  }
}
