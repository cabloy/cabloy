<script setup lang="ts">
import type { RadioGroupItemProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { RadioGroupIndicator, RadioGroupItem as RekaRadioGroupItem } from "reka-ui"
const props = defineProps<RadioGroupItemProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaRadioGroupItem data-slot="radio-group-item" v-bind="reactiveOmit(props, 'class')" :class="cn('aspect-square size-4 rounded-full border border-primary text-primary shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50', props.class)"><RadioGroupIndicator class="flex items-center justify-center"><span class="size-2 rounded-full bg-current" /></RadioGroupIndicator></RekaRadioGroupItem></template>
