<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogRoot,
  DialogTitle,
} from 'reka-ui';
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    restoreFocusId?: string;
  }>(),
  {
    open: false,
    title: '',
    restoreFocusId: '',
  },
);

const emit = defineEmits<{
  'update:open': [open: boolean];
}>();

const mounted = ref(false);
const previousActiveElement = ref<HTMLElement>();
// This POC has one Dialog. Use the same host ID in SSR and the client entry.
const portalId = 'shadcn-poc-dialog-host';
const titleId = `${useId()}-title`;
const descriptionId = `${useId()}-description`;

const close = () => emit('update:open', false);
const onRootOpenChange = (open: boolean) => emit('update:open', open);
function restoreFocus() {
  const getTarget = () =>
    props.restoreFocusId
      ? document.getElementById(props.restoreFocusId)
      : previousActiveElement.value;
  const target = getTarget();
  previousActiveElement.value = undefined;
  target?.focus();
  void nextTick(() => getTarget()?.focus());
}
function handleOpenChange(open: boolean, oldOpen: boolean) {
  if (open && !oldOpen) {
    previousActiveElement.value = document.activeElement as HTMLElement;
  } else if (!open && oldOpen) {
    restoreFocus();
  }
}
function handleKeydown(event: KeyboardEvent) {
  if (props.open && event.key === 'Escape') {
    event.preventDefault();
    close();
  }
}

onMounted(() => {
  mounted.value = true;
  window.addEventListener('keydown', handleKeydown, true);
  if (props.open) handleOpenChange(true, false);
});
onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeydown, true);
  if (props.open) restoreFocus();
});
watch(
  () => props.open,
  (open, oldOpen) => handleOpenChange(open, oldOpen),
  { flush: 'post' },
);
</script>

<template>
  <div :id="portalId" data-testid="shadcn-poc-dialog-portal"></div>
  <DialogRoot :open="props.open" @update:open="onRootOpenChange">
    <!-- This interaction-only dialog leaves the same empty host in SSR and initial hydration. -->
    <Teleport v-if="mounted && props.open" :to="`#${portalId}`">
      <DialogOverlay class="shadcn-poc-dialog-backdrop" @click="close" />
      <DialogContent
        force-mount
        class="shadcn-poc-dialog"
        aria-modal="true"
        :aria-label="props.title ? undefined : 'Dialog'"
        :aria-labelledby="props.title ? titleId : undefined"
        :aria-describedby="descriptionId"
        @escape-key-down="close"
      >
        <div class="shadcn-poc-dialog-header">
          <DialogTitle v-if="props.title" :id="titleId" class="shadcn-poc-dialog-title">
            {{ props.title }}
          </DialogTitle>
          <DialogClose as-child>
            <button
              type="button"
              class="shadcn-poc-dialog-close"
              aria-label="Close dialog"
              @click="close"
            >
              ×
            </button>
          </DialogClose>
        </div>
        <div class="shadcn-poc-dialog-content">
          <DialogDescription :id="descriptionId" class="shadcn-poc-dialog-description">
            Dialog content
          </DialogDescription>
          <slot />
        </div>
      </DialogContent>
    </Teleport>
  </DialogRoot>
</template>
