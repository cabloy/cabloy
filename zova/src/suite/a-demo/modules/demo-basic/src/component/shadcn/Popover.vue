<script lang="ts">
import { defineComponent, h } from 'vue';

export default defineComponent({
  name: 'ShadcnPocPopover',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: false },
  },
  emits: ['update:open'],
  setup(props, { attrs, emit, slots }) {
    const toggle = () => emit('update:open', !props.open);
    return () =>
      h('div', { ...attrs, class: ['shadcn-poc-popover', attrs.class] }, [
        h(
          'button',
          {
            'type': 'button',
            'class': 'shadcn-poc-button shadcn-poc-button-outline shadcn-poc-button-sm',
            'aria-expanded': props.open,
            'onClick': toggle,
          },
          slots.trigger?.() ?? 'Toggle popover',
        ),
        props.open
          ? h('div', { class: 'shadcn-poc-popover-content', role: 'dialog' }, slots.default?.())
          : null,
      ]);
  },
});
</script>
