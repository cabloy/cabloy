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
    return () => {
      const items = props.items as ShadcnPocSelectItem[];
      const selectedIndex = items.findIndex(item => Object.is(item.value, props.modelValue));
      return h(
        'select',
        {
          ...attrs,
          class: ['shadcn-poc-select', attrs.class],
          value: selectedIndex === -1 ? '' : selectedIndex,
          onChange: (event: Event) => {
            const index = Number((event.target as HTMLSelectElement).value);
            const item = items[index];
            emit('update:modelValue', item?.value ?? '');
          },
          onBlur: (event: FocusEvent) => emit('blur', event),
        },
        items.map((item, index) => h('option', { key: index, value: index }, item.label)),
      );
    };
  },
});
</script>
