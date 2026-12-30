<script setup lang="ts">
import type { SeparatorProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { Separator as RekaSeparator } from "reka-ui"
const props = withDefaults(defineProps<SeparatorProps & { class?: HTMLAttributes["class"] }>(), { orientation: 'horizontal' })
</script>
<template><RekaSeparator data-slot="separator" v-bind="reactiveOmit(props, 'class')" :class="cn('shrink-0 bg-border', props.orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px', props.class)" /></template>
