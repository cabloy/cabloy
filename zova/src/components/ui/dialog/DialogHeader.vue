<script setup lang="ts">
import type { HTMLAttributes } from 'vue';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
  <div data-slot="dialog-header" :class="['shadcn-dialog-header', props.class]">
    <slot />
  </div>
</template>
