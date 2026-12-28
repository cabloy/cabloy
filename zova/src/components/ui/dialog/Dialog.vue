<script setup lang="ts">
import { DialogContent, DialogDescription, DialogOverlay, DialogRoot, DialogTitle } from 'reka-ui';
import { nextTick, ref, useId, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    open?: boolean;
    title?: string;
    restoreFocusId?: string;
  }>(),
  { open: false, title: '', restoreFocusId: '' },
);

const emit = defineEmits<{
  'update:open': [open: boolean];
}>();

const portal = ref<HTMLElement>();
const id = useId();
let previousActiveElement: HTMLElement | undefined;

const close = () => emit('update:open', false);
function handleKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  event.preventDefault();
  event.stopPropagation();
  close();
}

watch(
  () => props.open,
  open => {
    if (!portal.value) return;
    if (open) {
      const active = document.activeElement;
      previousActiveElement = active instanceof HTMLElement ? active : undefined;
    } else {
      const target = document.getElementById(props.restoreFocusId) ?? previousActiveElement;
      previousActiveElement = undefined;
      void nextTick(() => {
        if (!props.open) target?.focus();
      });
    }
  },
);
</script>

<template>
  <div ref="portal" :id="`shadcn-dialog-${id}`" data-slot="dialog-portal"></div>
  <DialogRoot :open="props.open" @update:open="emit('update:open', $event)">
    <!-- The empty SSR host becomes a per-instance Teleport target only after mount. -->
    <Teleport v-if="portal && props.open" :to="portal">
      <DialogOverlay class="shadcn-dialog-backdrop" data-slot="dialog-overlay" @click="close" />
      <DialogContent
        force-mount
        class="shadcn-dialog"
        aria-modal="true"
        :aria-labelledby="`${id}-title`"
        :aria-describedby="`${id}-description`"
        @keydown="handleKeydown"
      >
        <div class="shadcn-dialog-header">
          <DialogTitle :id="`${id}-title`" class="shadcn-dialog-title">
            {{ props.title || 'Dialog' }}
          </DialogTitle>
          <button
            type="button"
            class="shadcn-dialog-close"
            aria-label="Close dialog"
            @click="close"
          >
            ×
          </button>
        </div>
        <div class="shadcn-dialog-content">
          <DialogDescription :id="`${id}-description`" class="shadcn-dialog-description">
            Dialog content
          </DialogDescription>
          <slot />
        </div>
      </DialogContent>
    </Teleport>
  </DialogRoot>
</template>

<style>
.shadcn-dialog-backdrop {
  position: fixed;
  z-index: 40;
  inset: 0;
  background: rgb(0 0 0 / 50%);
}

.shadcn-dialog {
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

.shadcn-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--color-shadcn-border);
  padding: 1rem;
}

.shadcn-dialog-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 600;
}

.shadcn-dialog-description {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}

.shadcn-dialog-close {
  border: 0;
  background: transparent;
  color: var(--color-shadcn-foreground);
  font-size: 1.5rem;
  line-height: 1;
}

.shadcn-dialog-content {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1rem;
}
</style>
