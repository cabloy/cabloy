<script lang="ts">
import { defineComponent, h } from 'vue';

export default defineComponent({
  name: 'ShadcnPocCard',
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () =>
      h('section', { ...attrs, class: ['shadcn-poc-card', attrs.class] }, [
        slots.header ? h('header', { class: 'shadcn-poc-card-header' }, slots.header()) : null,
        slots.default ? h('div', { class: 'shadcn-poc-card-content' }, slots.default()) : null,
        slots.footer ? h('footer', { class: 'shadcn-poc-card-footer' }, slots.footer()) : null,
      ]);
  },
});
</script>
