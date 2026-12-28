<script setup lang="ts">
import type { DialogDescriptionProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { DialogDescription as RekaDialogDescription, useForwardProps } from 'reka-ui';

const props = defineProps<DialogDescriptionProps & { class?: HTMLAttributes['class'] }>();
const forwarded = useForwardProps(props);
</script>

<template>
  <RekaDialogDescription
    data-slot="dialog-description"
    v-bind="forwarded"
    :class="['shadcn-dialog-description', props.class]"
  >
    <slot />
  </RekaDialogDescription>
</template>
