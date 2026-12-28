<script lang="ts">
import {
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  Teleport,
  useId,
  watch,
} from 'vue';

const focusableSelector =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default defineComponent({
  name: 'ShadcnPocDialog',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: false },
    title: { type: String, default: '' },
    restoreFocusId: { type: String, default: '' },
  },
  emits: ['update:open'],
  setup(props, { attrs, emit, slots }) {
    const dialogRef = ref<HTMLElement>();
    const previousActiveElement = ref<HTMLElement>();
    const titleId = `${useId()}-title`;

    const close = () => emit('update:open', false);
    const getFocusable = () => [
      ...(dialogRef.value?.querySelectorAll<HTMLElement>(focusableSelector) ?? []),
    ];
    const focusDialog = async () => {
      if (!props.open) return;
      await nextTick();
      const target = getFocusable()[0] ?? dialogRef.value;
      target?.focus();
    };
    const restoreFocus = () => {
      const getTarget = () =>
        props.restoreFocusId
          ? document.getElementById(props.restoreFocusId)
          : previousActiveElement.value;
      const target = getTarget();
      previousActiveElement.value = undefined;
      target?.focus();
      void nextTick(() => getTarget()?.focus());
    };
    const handleKeydown = (event: KeyboardEvent) => {
      if (!props.open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.value?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!dialogRef.value?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const handleOpenChange = async (open: boolean, oldOpen: boolean) => {
      if (open && !oldOpen) {
        previousActiveElement.value = document.activeElement as HTMLElement;
        await focusDialog();
      } else if (!open && oldOpen) {
        restoreFocus();
      }
    };

    onMounted(() => {
      window.addEventListener('keydown', handleKeydown, true);
      if (props.open) void handleOpenChange(true, false);
    });
    onBeforeUnmount(() => {
      window.removeEventListener('keydown', handleKeydown, true);
      if (props.open) restoreFocus();
    });
    watch(
      () => props.open,
      (open, oldOpen) => void handleOpenChange(open, oldOpen),
      { flush: 'post' },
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
                'aria-labelledby': props.title ? titleId : undefined,
                'aria-label': props.title ? undefined : 'Dialog',
                'tabindex': '-1',
              },
              [
                h('div', { class: 'shadcn-poc-dialog-header' }, [
                  props.title
                    ? h('h2', { id: titleId, class: 'shadcn-poc-dialog-title' }, props.title)
                    : null,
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
