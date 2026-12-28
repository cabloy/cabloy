<script lang="ts">
import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

export default defineComponent({
  name: 'ShadcnPocPopover',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: false },
    label: { type: String, default: 'Popover' },
  },
  emits: ['update:open'],
  setup(props, { attrs, emit, slots }) {
    const triggerRef = ref<HTMLButtonElement>();
    const contentRef = ref<HTMLElement>();
    const id = useId();
    const triggerId = `${id}-trigger`;
    const contentId = `${id}-content`;
    const toggle = () => emit('update:open', !props.open);
    const focusContent = async () => {
      if (!props.open) return;
      await nextTick();
      contentRef.value?.focus();
    };
    const close = () => emit('update:open', false);
    const handleKeydown = (event: KeyboardEvent) => {
      if (props.open && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    };
    onMounted(() => window.addEventListener('keydown', handleKeydown, true));
    onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown, true));
    watch(
      () => props.open,
      (open, oldOpen) => {
        if (open && !oldOpen) void focusContent();
        if (!open && oldOpen) void nextTick(() => triggerRef.value?.focus());
      },
    );
    return () =>
      h('div', { ...attrs, class: ['shadcn-poc-popover', attrs.class] }, [
        h(
          'button',
          {
            'ref': triggerRef,
            'id': triggerId,
            'type': 'button',
            'class': 'shadcn-poc-button shadcn-poc-button-outline shadcn-poc-button-sm',
            'aria-expanded': props.open,
            'aria-controls': contentId,
            'aria-haspopup': 'dialog',
            'onClick': toggle,
          },
          slots.trigger?.() ?? 'Toggle popover',
        ),
        props.open
          ? h(
              'div',
              {
                'ref': contentRef,
                'id': contentId,
                'class': 'shadcn-poc-popover-content',
                'role': 'dialog',
                'aria-label': props.label,
                'aria-labelledby': triggerId,
                'tabindex': '-1',
              },
              slots.default?.(),
            )
          : null,
      ]);
  },
});
</script>
