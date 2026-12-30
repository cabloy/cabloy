<script setup lang="ts">
import type { RadioGroupEmits, RadioGroupProps } from "reka-ui"
import { RadioGroupRoot, useForwardPropsEmits } from "reka-ui"
const props = defineProps<RadioGroupProps>()
const emits = defineEmits<RadioGroupEmits>()
const forwarded = useForwardPropsEmits(props, emits)
</script>
<template><RadioGroupRoot data-slot="radio-group" v-bind="forwarded"><slot /></RadioGroupRoot></template>
