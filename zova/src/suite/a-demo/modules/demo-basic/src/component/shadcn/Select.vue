<script lang="ts">
import { defineComponent, h } from 'vue';

export interface ShadcnPocSelectItem {
  label: string;
  value: string | number;
}

export default defineComponent({
  name: 'ShadcnPocSelect',
  inheritAttrs: false,
  props: {
    modelValue: { type: [String, Number], default: '' },
    items: { type: Array, default: () => [] },
  },
  emits: ['update:modelValue', 'blur'],
  setup(props, { attrs, emit }) {
    return () =>
      h(
        'select',
        {
          ...attrs,
          class: ['shadcn-poc-select', attrs.class],
          value: props.modelValue,
          onChange: (event: Event) => {
            const raw = (event.target as HTMLSelectElement).value;
            const item = (props.items as ShadcnPocSelectItem[]).find(
              candidate => String(candidate.value) === raw,
            );
            emit('update:modelValue', item?.value ?? raw);
          },
          onBlur: (event: FocusEvent) => emit('blur', event),
        },
        (props.items as ShadcnPocSelectItem[]).map(item =>
          h('option', { key: String(item.value), value: item.value }, item.label),
        ),
      );
  },
});
</script>
