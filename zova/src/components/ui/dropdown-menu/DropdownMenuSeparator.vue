<script setup lang="ts">
import type { DropdownMenuSeparatorProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DropdownMenuSeparator } from "reka-ui"

const props = defineProps<DropdownMenuSeparatorProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><DropdownMenuSeparator data-slot="dropdown-menu-separator" v-bind="reactiveOmit(props, 'class')" :class="cn('-mx-1 my-1 h-px bg-border', props.class)" /></template>
