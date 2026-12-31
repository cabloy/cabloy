import type { VNode } from 'vue';

import { createVNode } from 'vue';

import type { IIconRecord } from '../types/icon.ts';

import { ZIcon } from '../.metadata/index.ts';

export function $icon<K extends keyof IIconRecord>(
  name: K,
  size?: string | number,
  color?: string,
): VNode {
  // Omit dimensions when no size is requested so the parent component can
  // provide the icon size through its own design-system rules.
  const props: Record<string, unknown> = { name, color };
  if (size !== undefined) {
    props.width = size;
    props.height = size;
  }
  return createVNode(ZIcon, props);
}

export function $iconName<K extends keyof IIconRecord>(name: K): K {
  return name;
}
