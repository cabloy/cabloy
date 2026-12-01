import type { CallToolResult, Tool } from '@modelcontextprotocol/server';
import type { IResourcePageLink } from 'vona-module-a-ssr';

import {
  resourcePageLinksInputSchema,
  resourcePageLinksOutputSchema,
  resourcePageLinksToolDescription,
  resourcePageLinksToolName,
} from 'vona-module-a-ssr';

export {
  resourcePageLinksToolName,
  resolveResourcePageLink,
  resolveResourcePageLinks,
} from 'vona-module-a-ssr';
export type {
  IResourcePageLink,
  IResourcePageLinkRequest,
  TypeResourcePage,
} from 'vona-module-a-ssr';

export const resourcePageLinksTool: Tool = {
  name: resourcePageLinksToolName,
  description: resourcePageLinksToolDescription,
  inputSchema: resourcePageLinksInputSchema,
  outputSchema: resourcePageLinksOutputSchema,
  annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
};

export function resourcePageLinksResult(options: {
  sourceTool: string;
  resource: string;
  links: IResourcePageLink[];
}): CallToolResult {
  const structuredContent = {
    sourceTool: options.sourceTool,
    resource: options.resource,
    links: options.links,
  };
  const text = options.links.map(link => `${link.name}: ${link.uri}`).join('\n');
  return {
    content: [
      { type: 'text', text: text || 'No Resource page links available.' },
      ...options.links.map(link => ({
        type: 'resource_link' as const,
        uri: link.uri,
        name: link.name,
        description: link.description,
        mimeType: 'text/html',
      })),
    ],
    structuredContent,
  };
}
