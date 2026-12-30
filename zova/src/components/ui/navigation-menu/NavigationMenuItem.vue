<script setup lang="ts">
import type { NavigationMenuItemProps } from "reka-ui"
import { NavigationMenuItem as RekaNavigationMenuItem } from "reka-ui"
defineProps<NavigationMenuItemProps>()
</script>
<template><RekaNavigationMenuItem data-slot="navigation-menu-item" v-bind="$props"><slot /></RekaNavigationMenuItem></template>
