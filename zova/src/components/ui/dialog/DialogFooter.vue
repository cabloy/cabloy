<script setup lang="ts">
import type { HTMLAttributes } from 'vue';

const props = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
  <div data-slot="dialog-footer" :class="['shadcn-dialog-footer', props.class]">
    <slot />
  </div>
</template>
