<script lang="ts">
import { defineComponent, h } from 'vue';

export default defineComponent({
  name: 'ShadcnPocBadge',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () =>
      h('span', { ...attrs, class: ['shadcn-poc-badge', attrs.class] }, slots.default?.());
  },
});
</script>
