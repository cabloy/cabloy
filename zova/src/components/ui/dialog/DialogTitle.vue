<script setup lang="ts">
import type { DialogTitleProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

import { DialogTitle as RekaDialogTitle, useForwardProps } from 'reka-ui';

const props = defineProps<DialogTitleProps & { class?: HTMLAttributes['class'] }>();
const forwarded = useForwardProps(props);
</script>

<template>
  <RekaDialogTitle
    data-slot="dialog-title"
    v-bind="forwarded"
    :class="['shadcn-dialog-title', props.class]"
  >
    <slot />
  </RekaDialogTitle>
</template>
