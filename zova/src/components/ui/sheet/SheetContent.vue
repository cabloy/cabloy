<script setup lang="ts">
import type { DialogContentEmits, DialogContentProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { X } from '@lucide/vue'
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, useForwardPropsEmits } from "reka-ui"

const props = withDefaults(defineProps<DialogContentProps & { class?: HTMLAttributes["class"], side?: "left" | "right" }>(), {
  side: "left",
})
const emits = defineEmits<DialogContentEmits>()
const delegatedProps = reactiveOmit(props, "class", "side")
const forwarded = useForwardPropsEmits(delegatedProps, emits)
</script>

<template>
  <DialogPortal>
    <DialogOverlay class="bg-black/40 fixed inset-0 z-50" />
    <DialogContent
      data-slot="sheet-content"
      v-bind="forwarded"
      :show-close-button="true"
      :class="cn(
        'bg-background text-foreground fixed top-0 z-50 flex h-full w-[min(22rem,calc(100vw-2rem))] flex-col gap-4 p-6 shadow-xl outline-none',
        props.side === 'left' ? 'left-0' : 'right-0',
        props.class,
      )"
    >
      <slot />
      <DialogClose
        data-slot="sheet-close"
        class="ring-offset-background focus:ring-ring absolute top-4 right-4 rounded-md p-1 opacity-70 hover:opacity-100 focus:ring-2 focus:outline-none"
      >
        <X class="size-4" />
        <span class="sr-only">Close</span>
      </DialogClose>
    </DialogContent>
  </DialogPortal>
</template>
