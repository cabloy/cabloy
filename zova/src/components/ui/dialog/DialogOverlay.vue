<script setup lang="ts">
import type { DialogOverlayProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { DialogOverlay as RekaDialogOverlay } from 'reka-ui';

const props = defineProps<DialogOverlayProps & { class?: HTMLAttributes['class'] }>();
</script>

<template>
  <RekaDialogOverlay
    data-slot="dialog-overlay"
    v-bind="props"
    force-mount
    :class="['shadcn-dialog-overlay', props.class]"
  >
    <slot />
  </RekaDialogOverlay>
</template>
