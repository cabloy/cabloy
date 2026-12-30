<script setup lang="ts">
import type { NavigationMenuContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { NavigationMenuContent as RekaNavigationMenuContent } from "reka-ui"
const props = defineProps<NavigationMenuContentProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaNavigationMenuContent data-slot="navigation-menu-content" v-bind="reactiveOmit(props, 'class')" :class="cn('absolute left-0 top-full w-full rounded-md border border-border bg-popover p-4 text-popover-foreground shadow-md md:w-auto', props.class)"><slot /></RekaNavigationMenuContent></template>
