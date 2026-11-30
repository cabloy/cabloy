import { z } from 'zod';

import {
  chatImageReceiptSchema,
  imagePolicyToolName,
  imageSkillName,
  prepareImageToolName,
  uploadImageToolName,
} from '../chatImage.ts';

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
const studentImageNamePrompt = '请新建学生，姓名叫Kevin';
const studentImageFieldsPrompt = '手机号111111111111，培训级别是基础班，请使用这张照片。';
const uploadOnlyPrompt = '[chat-image-upload] Upload this photo to training-record:sceneImage.';
const studentImageScene = 'training-student:studentImage';
const uploadOnlyScene = 'training-record:sceneImage';
export const imageStudentArgs = { name: 'Kevin', mobile: '111111111111', level: 1 } as const;

const studentImageInput = z.strictObject({
  name: z.literal(imageStudentArgs.name),
  mobile: z.literal(imageStudentArgs.mobile),
  level: z.literal(imageStudentArgs.level),
  imageId: chatImageReceiptSchema.shape.result.shape.id,
});
const studentInput = z.strictObject({
  name: z.string().regex(/^Synthetic Student [A-Za-z0-9-]{1,64}$/),
  mobile: z.string().regex(/^0000000\d{4}$/),
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
const effectInput = z.strictObject({
  params: z.strictObject({ label: z.literal('synthetic-chat') }),
  body: z.strictObject({ amount: z.literal(2), note: z.null() }),
});
const imageUploadInput = z.strictObject({
  imageScene: z.enum([studentImageScene, uploadOnlyScene]),
  filename: z.union([z.literal('chat-image.jpg'), z.literal('chat-image.jpeg')]),
  mimeType: z.literal('image/jpeg'),
  base64: z.base64().min(4),
});

function imageContracts(tools: readonly string[], resultFor: (id: string) => unknown) {
  return tools.flatMap(tool =>
    (['input', 'output'] as const).flatMap(section => {
      const id = `image-contract-${tool}-${section}`;
      const result = resultFor(id);
      if (result == null) return [{ name: contract, args: { tool, section }, id }];
      z.object({
        tool: z.literal(tool),
        section: z.literal(section),
        contractVersion: z.literal(1),
        schema: z.object({}),
      }).parse(result);
      return [];
    }),
  );
}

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
          accepts: (args: object) =>
            studentInput.safeParse(args).success || studentImageInput.safeParse(args).success,
        } as const;
      }
      if (action === 'view') return { readOnly: true } as const;
    }
    if (controller === 'a-image.controller.image') {
      if (action === 'getUploadPolicy') return { readOnly: true } as const;
      if (action === 'uploadBase64') {
        return {
          readOnly: false,
          accepts: (args: object) => imageUploadInput.safeParse(args).success,
        } as const;
      }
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
    const studentImage = text === studentImageFieldsPrompt;
    const imageOnly = text === uploadOnlyPrompt;
    if (hasTool(uploadImageToolName))
      throw new Error('Chat exposed the upload Action to the model');
    if (confirmed?.toolName === uploadImageToolName) {
      if (hasTool(effectToolName) || hasTool(prepareImageToolName)) {
        throw new Error('Image continuation exposed an unrelated write tool');
      }
      const {
        result: { id },
      } = chatImageReceiptSchema.parse(confirmed.result);
      if (imageOnly) {
        if (hasTool(studentCreateToolName))
          throw new Error('Upload-only continuation exposed create');
        return { answer: `Image uploaded: ${id}.` };
      }
      if (!studentImage || !hasTool(studentCreateToolName)) {
        throw new Error('Missing exact create in the pinned image continuation');
      }
      const calls = imageContracts([studentCreateToolName], resultFor);
      if (calls.length) return { calls };
      return {
        calls: [call(studentCreateToolName, { ...imageStudentArgs, imageId: id }, 'image-create')],
      };
    }
    if (confirmed) {
      if (
        hasTool(studentCreateToolName) ||
        hasTool(effectToolName) ||
        hasTool(prepareImageToolName)
      ) {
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
    if (text === studentImageNamePrompt) {
      return {
        answer: hasTool(prepareImageToolName)
          ? '请补充手机号和培训级别。'
          : 'Attach an image to continue.',
      };
    }
    if (studentImage || imageOnly) {
      if (!hasTool(prepareImageToolName)) return { answer: 'Attach an image to continue.' };
      if (studentImage && previousPrompts.at(-1) !== studentImageNamePrompt) {
        throw new Error('Missing first-turn Student name for the retained image');
      }
      if (!resultFor('image-skill')) {
        return { calls: [call(loadSkill, { skill: imageSkillName }, 'image-skill')] };
      }
      z.object({
        skill: z.literal(imageSkillName),
        guidance: z.string().includes(prepareImageToolName),
      }).parse(resultFor('image-skill'));
      const imageScene = studentImage ? studentImageScene : uploadOnlyScene;
      const policy = (id: string) => call(imagePolicyToolName, { imageScene }, id);
      const prepare = (id: string) =>
        call(
          prepareImageToolName,
          {
            imageScene,
            ...(studentImage && {
              create: { tool: studentCreateToolName, field: 'imageId', args: imageStudentArgs },
            }),
          },
          id,
        );
      const policyResult = z.object({
        imageScene: z.literal(imageScene),
        public: z.boolean(),
        processing: z.object({ enableCrop: z.literal(studentImage) }),
      });
      const calls = imageContracts(
        [
          imagePolicyToolName,
          uploadImageToolName,
          ...(studentImage ? [studentCreateToolName] : []),
        ],
        resultFor,
      );
      if (calls.length) {
        // Reproduce a successful policy read that came too early to count as proof.
        return { calls: studentImage ? [...calls, policy('image-policy-early')] : calls };
      }
      if (studentImage) {
        policyResult.parse(resultFor('image-policy-early'));
        const rejected = resultFor('image-prepare-early');
        if (rejected == null) return { calls: [prepare('image-prepare-early')] };
        z.object({
          error: z.literal('read_image_policy'),
          guidance: z.string().includes(imagePolicyToolName),
        }).parse(rejected);
      }
      if (resultFor('image-policy') == null) return { calls: [policy('image-policy')] };
      policyResult.parse(resultFor('image-policy'));
      return { calls: [prepare('image-prepare')] };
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
