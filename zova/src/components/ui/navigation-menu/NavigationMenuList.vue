<script setup lang="ts">
import type { NavigationMenuListProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { NavigationMenuList } from "reka-ui"
const props = defineProps<NavigationMenuListProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><NavigationMenuList data-slot="navigation-menu-list" v-bind="reactiveOmit(props, 'class')" :class="cn('group flex flex-1 list-none items-center justify-center gap-1', props.class)"><slot /></NavigationMenuList></template>
