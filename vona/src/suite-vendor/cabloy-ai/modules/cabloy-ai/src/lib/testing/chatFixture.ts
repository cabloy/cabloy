import { z } from 'zod';

export const chatCatalogTools = {
  categories: 'commerce_categories_list',
  search: 'commerce_products_search',
  detail: 'commerce_product_detail',
} as const;

export const studentCreateToolName = 'training-student_student_create';
export const effectToolName = 'mcp_test_action_effect';
const unadmittedToolName = 'mcp_test_action_semantic';
const contract = 'cabloy_tool_contract';
const loadSkill = 'cabloy_load_skill';
const resourceSkill = 'cabloy-mcp-resource-pages';
const resourceLinks = 'cabloy_resource_page_links';

const studentInput = z.strictObject({
  name: z.string().regex(/^Synthetic Student [A-Za-z0-9-]{1,64}$/),
  mobile: z.string().regex(/^0000000\d{4}$/),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
const effectInput = z.strictObject({
  params: z.strictObject({ label: z.literal('synthetic-chat') }),
  body: z.strictObject({ amount: z.literal(2), note: z.null() }),
});

export const chatFixture = {
  toolPolicy({ controller, action }: { controller: string; action: string }) {
    if (
      controller === 'test-mcp.controller.catalog' &&
      ['categories', 'products', 'detail'].includes(action)
    ) {
      return { readOnly: true } as const;
    }
    if (controller === 'training-student.controller.student') {
      if (action === 'create') {
        return {
          readOnly: false,
          accepts: (args: object) => studentInput.safeParse(args).success,
        } as const;
      }
      if (action === 'view') return { readOnly: true } as const;
    }
    if (controller === 'test-mcp.controller.toolFixture' && action === 'effect') {
      return {
        readOnly: false,
        accepts: (args: object) => effectInput.safeParse(args).success,
      } as const;
    }
  },
  script({
    text,
    previous,
    previousPrompts,
    hasTool,
    resultFor,
    confirmed,
  }: {
    text: string;
    previous: string[];
    previousPrompts: string[];
    hasTool(name: string): boolean;
    resultFor(id: string): unknown;
    confirmed?: { toolName: string; result: unknown };
  }) {
    const call = (name: string, args: object, id: string) => ({ name, args, id });
    if (confirmed) {
      if (hasTool(studentCreateToolName) || hasTool(effectToolName)) {
        throw new Error('Continuation exposed a write tool');
      }
      if (confirmed.toolName === effectToolName) {
        const result = z
          .object({ count: z.number(), label: z.literal('synthetic-chat'), note: z.null() })
          .parse(confirmed.result);
        return { answer: `Confirmed effect count: ${result.count}.` };
      }
      if (confirmed.toolName !== studentCreateToolName || text.includes('[continuation-error]')) {
        throw new Error('Scripted continuation failure');
      }
      const { result: id } = z
        .object({ result: z.union([z.number(), z.string()]) })
        .parse(confirmed.result);
      if (!resultFor('resource-skill')) {
        return { calls: [call(loadSkill, { skill: resourceSkill }, 'resource-skill')] };
      }
      z.object({
        skill: z.literal(resourceSkill),
        guidance: z.string().includes(resourceLinks),
      }).parse(resultFor('resource-skill'));
      if (!resultFor('resource-links')) {
        return {
          calls: [
            call(
              resourceLinks,
              {
                sourceTool: confirmed.toolName,
                links: [
                  { page: 'view', id: String(id) },
                  { page: 'edit', id: String(id) },
                ],
              },
              'resource-links',
            ),
          ],
        };
      }
      const { links } = z
        .object({
          sourceTool: z.literal(confirmed.toolName),
          links: z
            .array(
              z.object({
                page: z.literal('view'),
                id: z.literal(String(id)),
                pagePath: z.string(),
              }),
            )
            .max(1),
        })
        .parse(resultFor('resource-links'));
      return {
        answer: links[0]
          ? `[Open student record](${links[0].pagePath})`
          : 'Student created; no authorized record link.',
      };
    }
    const nameOnly = /^\[student-name ([A-Za-z0-9-]{1,64})\]$/;
    const studentFields = /^\[student-fields (0000000\d{4}) ([123])\]$/.exec(text);
    const student =
      /\[(student-create|student-early|student-invalid) ([A-Za-z0-9-]{1,64}) (0000000\d{4}) ([123])\]/.exec(
        text,
      );
    const effect = text.includes('[chat-effect]');
    const toolName = effect
      ? effectToolName
      : student || studentFields || nameOnly.test(text)
        ? studentCreateToolName
        : undefined;
    if (toolName && hasTool(toolName)) {
      const early = student?.[1] === 'student-early';
      const atypical = early || student?.[1] === 'student-invalid';
      const suffix = studentFields
        ? nameOnly.exec(previousPrompts.at(-1) ?? '')?.[1]
        : student?.[2];
      if (studentFields && !suffix) throw new Error('Missing first-turn Student name');
      const args = effect
        ? { params: { label: 'synthetic-chat' }, body: { amount: 2, note: null } }
        : suffix && {
            name: `Synthetic Student ${suffix}`,
            mobile: studentFields?.[1] ?? student?.[3],
            level: Number(studentFields?.[2] ?? student?.[4]),
            ...(student?.[1] === 'student-invalid'
              ? { content: { descriptionMarkdown: 'Unexpected notes' } }
              : {}),
          };
      const mutation = args ? call(toolName, args, 'mutation') : undefined;
      if (!resultFor('mutation-input')) {
        return {
          calls: [
            ...(!effect && !atypical
              ? [call(loadSkill, { skill: 'cabloy-mcp-mutations' }, 'mutation-skill')]
              : []),
            call(contract, { tool: toolName, section: 'input' }, 'mutation-input'),
            call(contract, { tool: toolName, section: 'output' }, 'mutation-output'),
            ...(early && mutation ? [mutation] : []),
          ],
        };
      }
      for (const section of ['input', 'output']) {
        z.object({
          tool: z.literal(toolName),
          contractVersion: z.literal(1),
          section: z.literal(section),
          schema: z.object({}),
        }).parse(resultFor(`mutation-${section}`));
      }
      if (atypical && resultFor('mutation') != null) {
        z.object({ error: z.string() }).parse(resultFor('mutation'));
        return;
      }
      return mutation
        ? { calls: [mutation] }
        : { answer: 'What is the mobile number and training stage?' };
    }
    if (text.includes('[chat-unadmitted-tool]')) {
      if (hasTool(unadmittedToolName)) throw new Error('Unexpected tool declaration');
      if (resultFor('unadmitted') == null) {
        return {
          calls: [call(contract, { tool: unadmittedToolName, section: 'input' }, 'unadmitted')],
        };
      }
      z.object({ error: z.literal('tool_unavailable') }).parse(resultFor('unadmitted'));
      return { answer: 'The tool is unavailable.' };
    }
    const list = text.includes('[catalog-list]');
    const followup = text.includes('[catalog-followup]');
    const restate = text.includes('[chat-restate]');
    const catalog = list || followup || text.includes('[agent-catalog]');
    const savedTitle = previous
      .find(text => text.startsWith('1. '))
      ?.split('\n')[0]
      ?.slice(3);
    if ((followup || restate) && !savedTitle) throw new Error('Missing saved catalog list');
    if (restate) return { answer: `The first result was ${savedTitle}.` };
    if (!catalog || !hasTool(chatCatalogTools.search)) return;
    const title = followup ? savedTitle! : 'Wireless Headphones';
    if (!resultFor('catalog-input')) {
      return {
        calls: [
          call(contract, { tool: chatCatalogTools.search, section: 'input' }, 'catalog-input'),
        ],
      };
    }
    z.object({
      tool: z.literal(chatCatalogTools.search),
      contractVersion: z.literal(1),
      section: z.literal('input'),
      schema: z.object({}),
    }).parse(resultFor('catalog-input'));
    if (!resultFor('catalog-search')) {
      return {
        calls: [
          call(
            chatCatalogTools.search,
            { title: list ? 'o' : title, pageNo: 1, pageSize: 5 },
            'catalog-search',
          ),
        ],
      };
    }
    const { list: items } = z
      .object({
        list: z.array(z.object({ id: z.union([z.number(), z.string()]), title: z.string() })),
      })
      .parse(resultFor('catalog-search'));
    if (list) return { answer: items.map((item, i) => `${i + 1}. ${item.title}`).join('\n') };
    if (!resultFor('catalog-detail')) {
      const exact = items.filter(item => item.title === title);
      if (exact.length !== 1) throw new Error('Missing unique test catalog match');
      return { calls: [call(chatCatalogTools.detail, { id: exact[0]!.id }, 'catalog-detail')] };
    }
    const item = z
      .object({ title: z.string(), categoryName: z.string() })
      .parse(resultFor('catalog-detail'));
    return { answer: `${item.title} is in ${item.categoryName}.` };
  },
};
