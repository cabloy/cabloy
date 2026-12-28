<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import {
  DialogContent as RekaDialogContent,
  DialogPortal,
  injectDialogRootContext,
  useForwardPropsEmits,
} from 'reka-ui';
import { computed, ref } from 'vue';

import DialogClose from './DialogClose.vue';

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<
    DialogContentProps & {
      class?: HTMLAttributes['class'];
      portalId?: string;
      showCloseButton?: boolean;
      onClose?: () => void;
    }
  >(),
  { portalId: 'shadcn-dialog-instance', showCloseButton: true, onClose: undefined },
);
const emits = defineEmits<DialogContentEmits>();
const rootContext = injectDialogRootContext();
const portal = ref<HTMLElement>();

const delegatedProps = computed(() => {
  const {
    class: _class,
    portalId: _portalId,
    showCloseButton: _showCloseButton,
    onClose: _onClose,
    ...rest
  } = props;
  return rest;
});
const forwarded = useForwardPropsEmits(delegatedProps, emits);

function closeDialog() {
  rootContext.onOpenChange(false);
  props.onClose?.();
}

function handleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') closeDialog();
}
</script>

<template>
  <!-- Zova standalone SSR accepts simple #id Teleport targets, not body. -->
  <div ref="portal" :id="props.portalId" data-slot="dialog-portal"></div>
  <DialogPortal v-if="portal && rootContext.open.value" :to="portal">
    <div
      data-slot="dialog-overlay"
      class="shadcn-dialog-overlay"
      aria-hidden="true"
      @click="closeDialog"
    />
    <RekaDialogContent
      data-slot="dialog-content"
      v-bind="{ ...$attrs, ...forwarded }"
      :class="['shadcn-dialog-content', props.class]"
      @escape-key-down="closeDialog"
      @keydown="handleKeydown"
    >
      <slot />

      <DialogClose v-if="props.showCloseButton" as-child>
        <button
          type="button"
          class="shadcn-dialog-close"
          aria-label="Close dialog"
          @click="closeDialog"
        >
          <span aria-hidden="true">×</span>
          <span class="shadcn-dialog-sr-only">Close</span>
        </button>
      </DialogClose>
    </RekaDialogContent>
  </DialogPortal>
</template>

<style>
.shadcn-dialog-overlay {
  position: fixed;
  z-index: 40;
  inset: 0;
  background: rgb(0 0 0 / 50%);
}

.shadcn-dialog-content {
  position: fixed;
  z-index: 41;
  pointer-events: auto;
  top: 50%;
  left: 50%;
  width: min(32rem, calc(100vw - 2rem));
  transform: translate(-50%, -50%);
  border: 1px solid var(--color-shadcn-border);
  border-radius: 0.75rem;
  background: var(--color-shadcn-background);
  color: var(--color-shadcn-foreground);
  box-shadow: 0 16px 48px rgb(0 0 0 / 25%);
}

.shadcn-dialog-close {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  border: 0;
  border-radius: 0.25rem;
  background: transparent;
  color: var(--color-shadcn-foreground);
  font-size: 1.5rem;
  line-height: 1;
}

.shadcn-dialog-close:focus-visible {
  outline: 2px solid var(--color-shadcn-ring);
  outline-offset: 2px;
}

.shadcn-dialog-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  padding: 0;
  margin: -1px;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
</style>
