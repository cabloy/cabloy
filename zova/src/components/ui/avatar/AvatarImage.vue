<script setup lang="ts">
import type { AvatarImageProps } from "reka-ui"
import { AvatarImage as RekaAvatarImage } from "reka-ui"
defineProps<AvatarImageProps>()
</script>
<template><RekaAvatarImage data-slot="avatar-image" v-bind="$props" class="aspect-square size-full object-cover" /></template>
