<script setup lang="ts">
import type { AvatarRootProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { AvatarRoot } from "reka-ui"
const props = defineProps<AvatarRootProps & { class?: HTMLAttributes["class"] }>()
</script>
<template><AvatarRoot data-slot="avatar" v-bind="reactiveOmit(props, 'class')" :class="cn('relative flex size-8 shrink-0 overflow-hidden rounded-full', props.class)"><slot /></AvatarRoot></template>
