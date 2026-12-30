<script setup lang="ts">
import type { NavigationMenuItemProps } from "reka-ui"
defineProps<NavigationMenuItemProps>()
</script>
<template><NavigationMenuItem data-slot="navigation-menu-item" v-bind="$props"><slot /></NavigationMenuItem></template>
