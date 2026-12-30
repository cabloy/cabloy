<script setup lang="ts">
import type { DropdownMenuLabelProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DropdownMenuLabel as RekaDropdownMenuLabel } from "reka-ui"

const props = defineProps<DropdownMenuLabelProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaDropdownMenuLabel data-slot="dropdown-menu-label" v-bind="reactiveOmit(props, 'class')" :class="cn('px-2 py-1.5 text-sm font-semibold', props.class)"><slot /></RekaDropdownMenuLabel></template>
