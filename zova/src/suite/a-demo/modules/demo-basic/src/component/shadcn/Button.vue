<script lang="ts">
import type { VNode } from 'vue';

import { cloneVNode, defineComponent, h } from 'vue';
import { ZButton } from 'zova-module-basic-button';

const variants = {
  default: 'shadcn-poc-button shadcn-poc-button-default',
  secondary: 'shadcn-poc-button shadcn-poc-button-secondary',
  outline: 'shadcn-poc-button shadcn-poc-button-outline',
  ghost: 'shadcn-poc-button shadcn-poc-button-ghost',
  destructive: 'shadcn-poc-button shadcn-poc-button-destructive',
} as const;

const sizes = {
  default: 'shadcn-poc-button-default-size',
  sm: 'shadcn-poc-button-sm',
  lg: 'shadcn-poc-button-lg',
  icon: 'shadcn-poc-button-icon',
} as const;

export default defineComponent({
  name: 'ShadcnPocButton',
  inheritAttrs: false,
  props: {
    variant: { type: String, default: 'default' },
    size: { type: String, default: 'default' },
    asChild: { type: Boolean, default: false },
  },
  setup(props, { attrs, slots }) {
    return () => {
      const className = [
        variants[props.variant as keyof typeof variants] ?? variants.default,
        sizes[props.size as keyof typeof sizes] ?? sizes.default,
      ];
      if (props.asChild) {
        const child = slots.default?.().find((item: VNode) => item.type !== Symbol.for('v-cmt'));
        return child
          ? cloneVNode(child, {
              ...attrs,
              class: [className, attrs.class],
            })
          : null;
      }
      // ZButton remains the behavior owner: duplicate-click prevention, loading and onError
      // are intentionally not reimplemented by this visual adapter.
      return h(
        ZButton,
        {
          ...attrs,
          type: attrs.type ?? 'button',
          class: [className, attrs.class],
        },
        slots,
      );
    };
  },
});
</script>
