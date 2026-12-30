<script setup lang="ts">
import { NavigationMenuRoot } from "reka-ui"

defineOptions({ inheritAttrs: false })
</script>
<template><NavigationMenuRoot data-slot="navigation-menu" v-bind="$attrs"><slot /></NavigationMenuRoot></template>
