import { shallowRef } from 'vue';

export type CopyFeedbackGroup = ReturnType<typeof createCopyFeedbackGroup>;

export function createCopyFeedbackGroup() {
  const copied = shallowRef<symbol>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const generation = shallowRef(0);

  function clear(owner?: symbol) {
    if (owner !== undefined && copied.value !== owner) return;
    clearTimeout(timer);
    timer = undefined;
    copied.value = undefined;
  }

  return {
    get generation() {
      return generation.value;
    },
    isCopied: (owner: symbol) => copied.value === owner,
    clear,
    show(owner: symbol) {
      clear();
      copied.value = owner;
      timer = setTimeout(clear, 2000);
    },
    reset() {
      ++generation.value;
      clear();
    },
  };
}
