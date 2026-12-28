<script lang="ts">
import {
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  Teleport,
  watch,
} from 'vue';

export default defineComponent({
  name: 'ShadcnPocDialog',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' },
  },
  emits: ['update:open'],
  setup(props, { attrs, emit, slots }) {
    const dialogRef = ref<HTMLElement>();
    const close = () => emit('update:open', false);
    const handleKeydown = (event: KeyboardEvent) => {
      if (props.open && event.key === 'Escape') close();
    };
    const focusDialog = async () => {
      if (!props.open) return;
      await nextTick();
      dialogRef.value?.focus();
    };
    onMounted(() => {
      window.addEventListener('keydown', handleKeydown, true);
      void focusDialog();
    });
    onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown, true));
    watch(
      () => props.open,
      () => void focusDialog(),
    );
    return () =>
      props.open
        ? h(Teleport, { to: 'body' }, [
            h('div', { class: 'shadcn-poc-dialog-backdrop', onClick: close }),
            h(
              'div',
              {
                ...attrs,
                'ref': dialogRef,
                'class': 'shadcn-poc-dialog',
                'role': 'dialog',
                'aria-modal': 'true',
                'tabindex': '-1',
                'onKeydown': handleKeydown,
              },
              [
                h('div', { class: 'shadcn-poc-dialog-header' }, [
                  h('h2', { class: 'shadcn-poc-dialog-title' }, props.title),
                  h(
                    'button',
                    {
                      'type': 'button',
                      'class': 'shadcn-poc-dialog-close',
                      'aria-label': 'Close dialog',
                      'onClick': close,
                    },
                    '×',
                  ),
                ]),
                h('div', { class: 'shadcn-poc-dialog-content' }, slots.default?.()),
              ],
            ),
          ])
        : null;
  },
});
</script>
