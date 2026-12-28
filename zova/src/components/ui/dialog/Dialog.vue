<script setup lang="ts">
import type { DialogRootEmits, DialogRootProps } from 'reka-ui';

import { DialogRoot } from 'reka-ui';
import { nextTick, ref, watch } from 'vue';

const props = defineProps<DialogRootProps & { restoreFocusId?: string }>();
const emits = defineEmits<DialogRootEmits>();
const previousActiveElement = ref<HTMLElement>();
const localOpen = ref(props.open ?? props.defaultOpen ?? false);
watch(
  () => props.open,
  value => {
    if (value !== undefined) localOpen.value = value;
  },
);
watch(localOpen, open => {
  if (open !== props.open) emits('update:open', open);

  if (typeof document === 'undefined') return;
  if (open) {
    const active = document.activeElement;
    previousActiveElement.value = active instanceof HTMLElement ? active : undefined;
    return;
  }
  const target = document.getElementById(props.restoreFocusId ?? '') ?? previousActiveElement.value;
  previousActiveElement.value = undefined;
  void nextTick(() => target?.focus());
});
</script>

<template>
  <DialogRoot
    v-slot="slotProps"
    v-model:open="localOpen"
    :default-open="props.defaultOpen"
    :modal="props.modal ?? true"
    :unmount-on-hide="props.unmountOnHide"
    data-slot="dialog"
  >
    <slot v-bind="slotProps" />
  </DialogRoot>
</template>
