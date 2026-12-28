<script lang="ts">
import { defineComponent, h } from 'vue';

export default defineComponent({
  name: 'ShadcnPocInput',
  inheritAttrs: false,
  props: {
    modelValue: { type: [String, Number], default: '' },
  },
  emits: ['update:modelValue', 'blur'],
  setup(props, { attrs, emit }) {
    return () =>
      h('input', {
        ...attrs,
        class: ['shadcn-poc-input', attrs.class],
        value: props.modelValue,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLInputElement).value),
        onBlur: (event: FocusEvent) => emit('blur', event),
      });
  },
});
</script>
