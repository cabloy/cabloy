<script setup lang="ts">
import type { DropdownMenuItemProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DropdownMenuItem as RekaDropdownMenuItem } from "reka-ui"

const props = defineProps<DropdownMenuItemProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaDropdownMenuItem data-slot="dropdown-menu-item" v-bind="reactiveOmit(props, 'class')" :class="cn('relative flex cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden transition-colors focus:bg-muted focus:text-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50', props.class)"><slot /></RekaDropdownMenuItem></template>
