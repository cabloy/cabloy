import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  chatCatalogTools,
  contractToolName,
  effectInput,
  effectToolName,
  unadmittedToolName,
} from 'vona-module-test-mcp/testing';

void describe('test-mcp AI fixture contract', () => {
  void it('keeps MCP-owned tool identities and effect input stable', () => {
    assert.deepEqual(chatCatalogTools, {
      categories: 'commerce_categories_list',
      search: 'commerce_products_search',
      detail: 'commerce_product_detail',
    });
    assert.equal(effectToolName, 'mcp_test_action_effect');
    assert.equal(unadmittedToolName, 'mcp_test_action_semantic');
    assert.equal(contractToolName, 'cabloy_tool_contract');
    assert.deepEqual(effectInput, {
      params: { label: 'synthetic-chat' },
      body: { amount: 2, note: null },
    });
  });
});
