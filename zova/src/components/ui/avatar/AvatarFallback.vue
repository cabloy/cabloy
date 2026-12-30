<script setup lang="ts">
import type { AvatarFallbackProps } from "reka-ui"
import { AvatarFallback } from "reka-ui"
defineProps<AvatarFallbackProps>()
</script>
<template><AvatarFallback data-slot="avatar-fallback" v-bind="$props" class="flex size-full items-center justify-center rounded-full bg-muted text-muted-foreground"><slot /></AvatarFallback></template>
