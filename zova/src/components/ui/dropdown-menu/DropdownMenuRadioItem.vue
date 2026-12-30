<script setup lang="ts">
import type { DropdownMenuRadioItemProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DropdownMenuItemIndicator, DropdownMenuRadioItem as RekaDropdownMenuRadioItem } from "reka-ui"

const props = defineProps<DropdownMenuRadioItemProps & { class?: HTMLAttributes["class"] }>()
defineOptions({ inheritAttrs: false })
</script>
<template><RekaDropdownMenuRadioItem data-slot="dropdown-menu-radio-item" v-bind="{ ...$attrs, ...reactiveOmit(props, 'class') }" :class="cn('relative flex cursor-default select-none items-center rounded-md py-1.5 pr-2 pl-8 text-sm outline-hidden focus:bg-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-50', props.class)"><span class="absolute left-2 flex size-4 items-center justify-center"><DropdownMenuItemIndicator>✓</DropdownMenuItemIndicator></span><slot /></RekaDropdownMenuRadioItem></template>
