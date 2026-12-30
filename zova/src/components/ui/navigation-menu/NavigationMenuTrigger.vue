<script setup lang="ts">
import type { NavigationMenuTriggerProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { NavigationMenuTrigger as RekaNavigationMenuTrigger } from "reka-ui"
const props = defineProps<NavigationMenuTriggerProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaNavigationMenuTrigger data-slot="navigation-menu-trigger" v-bind="reactiveOmit(props, 'class')" :class="cn('group inline-flex h-9 items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus:bg-muted', props.class)"><slot /></RekaNavigationMenuTrigger></template>
