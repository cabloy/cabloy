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

interface INativeComponentListeners {
  nativeOnClick?: (e: MouseEvent) => void;
  nativeOnDblclick?: (e: MouseEvent) => void;
  nativeOnMouseenter?: (e: MouseEvent) => void;
  nativeOnMouseleave?: (e: MouseEvent) => void;
  nativeOnMouseover?: (e: MouseEvent) => void;
  nativeOnMouseout?: (e: MouseEvent) => void;
  nativeOnMousedown?: (e: MouseEvent) => void;
  nativeOnMouseup?: (e: MouseEvent) => void;
  nativeOnKeydown?: (e: KeyboardEvent) => void;
  nativeOnKeyup?: (e: KeyboardEvent) => void;
  nativeOnFocus?: (e: FocusEvent) => void;
  nativeOnBlur?: (e: FocusEvent) => void;
  nativeOnChange?: (e: Event) => void;
  nativeOnInput?: (e: Event) => void;
  nativeOnSubmit?: (e: Event) => void;
  nativeOnScroll?: (e: Event) => void;
  nativeOnWheel?: (e: WheelEvent) => void;
  nativeOnContextmenu?: (e: MouseEvent) => void;
}

type ComponentFallthroughListeners = {
  [
    K in keyof INativeComponentListeners as K extends `nativeOn${infer EventName}`
      ? `on${EventName}`
      : never
  ]: INativeComponentListeners[K];
};

// Type support only: the component controls fallthrough at runtime.
// Vue intersects these listener types with any component-declared props or emits of the same name.
export interface IComponentIntrinsicAttributes
  extends INativeComponentListeners, ComponentFallthroughListeners {
  'class'?: unknown;
  'style'?: unknown;
  'role'?: string;
  'title'?: string;
  'aria-atomic'?: boolean | 'true' | 'false';
  'aria-describedby'?: string;
  'aria-label'?: string;
  'aria-live'?: 'off' | 'assertive' | 'polite';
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
