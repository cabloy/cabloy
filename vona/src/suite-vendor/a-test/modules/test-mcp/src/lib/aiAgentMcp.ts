import { toolContractName } from 'vona-module-cabloy-mcp/testing';
import { z } from 'zod';

export const chatCatalogTools = {
  categories: 'commerce_categories_list',
  search: 'commerce_products_search',
  detail: 'commerce_product_detail',
} as const;

export const effectToolName = 'mcp_test_action_effect';
export const unadmittedToolName = 'mcp_test_action_semantic';
export { toolContractName as contractToolName };
export const loadSkillToolName = 'cabloy_load_skill';
export const resourceSkillName = 'cabloy-mcp-resource-pages';
export const resourceLinksToolName = 'cabloy_resource_page_links';

export const effectInput = {
  params: { label: 'synthetic-chat' },
  body: { amount: 2, note: null },
} as const;
export const effectInputSchema = z.strictObject({
  params: z.strictObject({ label: z.literal('synthetic-chat') }),
  body: z.strictObject({ amount: z.literal(2), note: z.null() }),
});
