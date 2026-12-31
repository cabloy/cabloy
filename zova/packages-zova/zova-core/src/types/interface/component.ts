import 'vue';
import 'vue/jsx-runtime';
import '@vue/runtime-dom';
import type { VNode } from '@vue/runtime-dom';

declare module 'vue' {
  export interface ComponentCustomOptions {
    meta?: {
      global?: boolean;
    };
  }

  export interface AllowedComponentProps extends IComponentIntrinsicAttributes {}
}

interface IComponentEventListeners {
  onClick?: (e: MouseEvent) => void;
  onDblclick?: (e: MouseEvent) => void;
  onMouseenter?: (e: MouseEvent) => void;
  onMouseleave?: (e: MouseEvent) => void;
  onMouseover?: (e: MouseEvent) => void;
  onMouseout?: (e: MouseEvent) => void;
  onMousedown?: (e: MouseEvent) => void;
  onMouseup?: (e: MouseEvent) => void;
  onKeydown?: (e: KeyboardEvent) => void;
  onKeyup?: (e: KeyboardEvent) => void;
  onFocus?: (e: FocusEvent) => void;
  onBlur?: (e: FocusEvent) => void;
  onChange?: (e: Event) => void;
  onInput?: (e: Event) => void;
  onSubmit?: (e: Event) => void;
  onScroll?: (e: Event) => void;
  onWheel?: (e: WheelEvent) => void;
  onContextmenu?: (e: MouseEvent) => void;
}

type NativeComponentListeners = {
  [
    K in keyof IComponentEventListeners as K extends `on${infer EventName}`
      ? `nativeOn${EventName}`
      : never
  ]: IComponentEventListeners[K];
};

// Type support only: the component controls fallthrough at runtime.
// Vue intersects these listener types with any component-declared props or emits of the same name.
export interface IComponentIntrinsicAttributes
  extends IComponentEventListeners, NativeComponentListeners {
  'class'?: unknown;
  'style'?: unknown;
  'role'?: string;
  'title'?: string;
  'aria-atomic'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
  'aria-label'?: string;
  'aria-live'?: 'off' | 'assertive' | 'polite';
  'value'?: unknown;
  'onSelect'?: unknown;
  'alt'?: unknown;
}

declare module 'vue/jsx-runtime' {
  namespace JSX {
    // need define class/style in IntrinsicAttributes
    export interface IntrinsicAttributes {}
  }
}

declare module '@vue/runtime-dom' {
  export interface HTMLAttributes {
    onVnodeMounted?: (vnode: VNode) => void;
  }

  export interface LabelHTMLAttributes {
    htmlFor?: string;
  }

  export interface SVGAttributes {
    strokeLinecap?: string;
    strokeLinejoin?: string;
    strokeWidth?: string;
  }
}
