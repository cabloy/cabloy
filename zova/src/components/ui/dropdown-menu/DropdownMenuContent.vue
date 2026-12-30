<script setup lang="ts">
import type { DropdownMenuContentEmits, DropdownMenuContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DropdownMenuContent as RekaDropdownMenuContent, DropdownMenuPortal, useForwardPropsEmits } from "reka-ui"

const props = withDefaults(defineProps<DropdownMenuContentProps & { class?: HTMLAttributes["class"] }>(), { align: "end", sideOffset: 4 })
const emits = defineEmits<DropdownMenuContentEmits>()
const forwarded = useForwardPropsEmits(reactiveOmit(props, "class"), emits)
</script>
<template>
  <DropdownMenuPortal>
    <RekaDropdownMenuContent data-slot="dropdown-menu-content" v-bind="{ ...$attrs, ...forwarded }" :class="cn('z-50 min-w-32 overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md outline-hidden', props.class)">
      <slot />
    </RekaDropdownMenuContent>
  </DropdownMenuPortal>
</template>
