<script setup lang="ts">
import type { NavigationMenuLinkProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { NavigationMenuLink as RekaNavigationMenuLink } from "reka-ui"
const props = defineProps<NavigationMenuLinkProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><RekaNavigationMenuLink data-slot="navigation-menu-link" v-bind="reactiveOmit(props, 'class')" :class="cn('block select-none rounded-md px-3 py-2 text-sm font-medium leading-none no-underline outline-none transition-colors hover:bg-muted focus:bg-muted', props.class)"><slot /></RekaNavigationMenuLink></template>
