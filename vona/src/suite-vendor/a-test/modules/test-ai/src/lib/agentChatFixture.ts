import type { IAiAgentFixture } from 'vona-module-cabloy-ai';

import { resolveSchema } from 'vona-module-a-ssr';
import {
  chatImageReceiptSchema,
  imagePolicyToolName,
  imageSkillName,
  prepareImageToolName,
  stageImageReplacementToolName,
  uploadImageToolName,
} from 'vona-module-cabloy-ai/testing';
import {
  chatCatalogTools,
  contractToolName,
  effectInputSchema,
  effectToolName,
  loadSkillToolName,
  resourceLinksToolName,
  resourceSkillName,
  unadmittedToolName,
} from 'vona-module-test-mcp/testing';
import {
  acceptsStudentImageUpdate,
  imageReplacementMobile,
  imageReplacePrompt,
  imageReplacePromptPattern,
  imageReplacedAnswer,
  imageReplacementUnverifiedAnswer,
  imageStudentArgs,
  studentCreateToolName,
  studentImageFieldsPrompt,
  studentImageNamePrompt,
  studentImageScene,
  studentInput,
  studentImageInput,
  nestedStudentUpdateInput,
  imageId,
  maskedMobile,
  studentViewToolName,
  studentUpdateToolName,
  parseNestedStudentPrompt,
  parseNestedStudentUpdateDetail,
  nestedStudentExpectedTraining,
  mutationSkill,
} from 'vona-module-training-student/testing';
import { z } from 'zod';

export {
  chatImageReceiptSchema,
  imageReplacementMobile,
  imageReplacePrompt,
  imageReplacePromptPattern,
  imageReplacedAnswer,
  imageReplacementUnverifiedAnswer,
  imageStudentArgs,
  studentCreateToolName,
  studentImageScene,
  studentUpdateToolName,
  studentViewToolName,
};

const contract = contractToolName;
const loadSkill = loadSkillToolName;
const resourceSkill = resourceSkillName;
const resourceLinks = resourceLinksToolName;
const uploadOnlyPrompt = '[chat-image-upload] Upload this photo to training-record:sceneImage.';
const uploadOnlyScene = 'training-record:sceneImage';

const imageUploadInput = z.strictObject({
  imageScene: z.enum([studentImageScene, uploadOnlyScene]),
  filename: z.union([z.literal('chat-image.jpg'), z.literal('chat-image.jpeg')]),
  mimeType: z.literal('image/jpeg'),
  base64: z.base64().min(4),
});

function imageContracts(tools: readonly string[], resultFor: (id: string) => unknown) {
  return tools.flatMap(tool => {
    const id = `image-contract-${tool}`;
    const result = resultFor(id);
    if (result == null) return [{ name: contract, args: { tool, section: 'input-output' }, id }];
    const envelope = {
      tool: z.literal(tool),
      contractVersion: z.literal(1),
      schema: z.object({}),
    };
    z.strictObject({
      input: z.object({
        ...envelope,
        section: z.literal('input'),
        ...(tool === studentUpdateToolName && {
          description: z
            .string()
            .regex(
              /A mobile matching the masked format .* preserves the stored mobile|手机号符合脱敏格式.*时保留数据库原值/,
            ),
        }),
      }),
      output: z.object({ ...envelope, section: z.literal('output') }),
    }).parse(result);
    return [];
  });
}

// Compatibility orchestrator for the existing Chat ATP. Domain schemas and constants live in their
// owning modules; splitting the cross-module script itself remains a separate bounded follow-up.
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
      if (action === 'update') {
        return {
          readOnly: false,
          accepts: (args: object) =>
            acceptsStudentImageUpdate(args) || nestedStudentUpdateInput.safeParse(args).success,
        } as const;
      }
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
        accepts: (args: object) => effectInputSchema.safeParse(args).success,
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
    const replacement = imageReplacePromptPattern.exec(text);
    if (hasTool(uploadImageToolName))
      throw new Error('Chat exposed the upload Action to the model');
    if (
      hasTool(stageImageReplacementToolName) &&
      (!replacement || confirmed?.toolName !== uploadImageToolName)
    ) {
      throw new Error('Chat exposed replacement staging outside the pinned continuation');
    }
    if (replacement) {
      const [, id, fault, wrongTarget] = replacement;
      const targetId = id!;
      const replace = {
        tool: studentUpdateToolName,
        view: studentViewToolName,
        field: 'imageId',
        id: targetId,
      };
      const view = () => ({
        calls: [call(studentViewToolName, { id: targetId }, 'replacement-view')],
      });
      if (
        (confirmed || hasTool(prepareImageToolName)) &&
        (hasTool(studentCreateToolName) || hasTool(effectToolName))
      ) {
        throw new Error('Image replacement exposed an unrelated write tool');
      }
      if (confirmed?.toolName === studentUpdateToolName) {
        if (hasTool(studentUpdateToolName) || hasTool(prepareImageToolName)) {
          throw new Error('Completed replacement exposed a write tool');
        }
        const {
          imageReplacement: { verified },
        } = z
          .strictObject({
            result: z.null(),
            imageReplacement: z.strictObject({ verified: z.boolean() }),
          })
          .parse(confirmed.result);
        return { answer: verified ? imageReplacedAnswer : imageReplacementUnverifiedAnswer };
      }
      if (confirmed?.toolName === uploadImageToolName) {
        if (hasTool(prepareImageToolName) || hasTool(studentUpdateToolName)) {
          throw new Error(
            'Replacement continuation exposed a callable native write or preparation',
          );
        }
        if (!hasTool(stageImageReplacementToolName) || !hasTool(studentViewToolName)) {
          return { answer: 'Image uploaded; the Student replacement is unavailable.' };
        }
        chatImageReceiptSchema.parse(confirmed.result);
        const calls: ReturnType<typeof call>[] = imageContracts(
          [studentUpdateToolName, studentViewToolName],
          resultFor,
        );
        const skill = resultFor('image-skill');
        if (skill == null) calls.unshift(call(loadSkill, { skill: imageSkillName }, 'image-skill'));
        if (calls.length) {
          if (fault === 'early-view')
            calls.push(call(studentViewToolName, { id: targetId }, 'early-view'));
          return { calls };
        }
        z.object({
          skill: z.literal(imageSkillName),
          guidance: z.string().includes(stageImageReplacementToolName),
        }).parse(skill);
        if (fault === 'early-view') {
          z.strictObject({
            error: z.literal('load_image_replacement_contracts_in_an_earlier_step'),
            guidance: z.string(),
          }).parse(resultFor('early-view'));
        }
        const stage = (args = {}) => call(stageImageReplacementToolName, args, 'replacement-stage');
        const detail = resultFor('replacement-view');
        if (detail == null) {
          const next = view();
          if (fault === 'early-stage') next.calls.push(stage());
          return next;
        }
        const review = resultFor('replacement-stage');
        if (review != null) {
          if (fault === 'early-stage' || fault === 'incomplete-detail' || wrongTarget) {
            z.strictObject({
              error: z.literal('read_image_replacement_detail_in_an_earlier_step'),
              guidance: z.string(),
            }).parse(review);
          } else {
            z.strictObject({ error: z.literal('tool_unavailable') }).parse(review);
          }
          return { answer: 'Image uploaded; the proposed Student replacement was not accepted.' };
        }
        // Verify the authorized detail and its documented mask, but never reconstruct the update.
        if (fault !== 'incomplete-detail') {
          z.object({ id: z.literal(targetId), mobile: maskedMobile }).parse(detail);
        }
        if (wrongTarget) {
          const denied = resultFor('unpinned-view');
          if (denied == null) {
            return { calls: [call(studentViewToolName, { id: wrongTarget }, 'unpinned-view')] };
          }
          z.strictObject({ error: z.literal('tool_unavailable') }).parse(denied);
        }
        return { calls: [stage(fault === 'invalid-stage-args' ? { imageId: '1' } : {})] };
      }
      if (confirmed) throw new Error('Unexpected replacement source');
      if (!hasTool(prepareImageToolName)) return { answer: 'Attach an image to continue.' };
      if (hasTool(studentUpdateToolName))
        throw new Error('Image preparation exposed the update Action');
      const calls: ReturnType<typeof call>[] = imageContracts(
        [imagePolicyToolName, uploadImageToolName, studentUpdateToolName, studentViewToolName],
        resultFor,
      );
      const skill = resultFor('image-skill');
      if (skill == null) calls.unshift(call(loadSkill, { skill: imageSkillName }, 'image-skill'));
      if (calls.length) return { calls };
      z.object({
        skill: z.literal(imageSkillName),
        guidance: z.string().includes(prepareImageToolName),
      }).parse(skill);
      const prepare = (id: string) =>
        call(
          prepareImageToolName,
          {
            imageScene: studentImageScene,
            replace: fault === 'wrong-field' ? { ...replace, field: 'image' } : replace,
          },
          id,
        );
      const ordering = fault === 'prepare-ordering';
      if (resultFor('image-policy') == null) {
        const policy = call(imagePolicyToolName, { imageScene: studentImageScene }, 'image-policy');
        return { calls: ordering ? [policy] : [policy, ...view().calls] };
      }
      z.object({ imageScene: z.literal(studentImageScene), public: z.boolean() }).parse(
        resultFor('image-policy'),
      );
      const detail = resultFor('replacement-view');
      if (detail == null) {
        if (!ordering) throw new Error('Missing Student detail from the policy read step');
        return { calls: [...view().calls, prepare('replacement-prepare-early')] };
      }
      z.object({ id: imageId, mobile: maskedMobile })
        .refine(value => String(value.id) === targetId)
        .parse(detail);
      const prepared = resultFor('replacement-prepare');
      if (prepared != null) {
        z.object({ error: z.string() }).parse(prepared);
        return { answer: 'The Student photo replacement could not be prepared.' };
      }
      if (ordering) {
        z.strictObject({
          error: z.literal('wait_for_image_replace_detail'),
          guidance: z.string(),
        }).parse(resultFor('replacement-prepare-early'));
        // Repeat an exact contract after the valid view; the first lookup still qualifies it.
        return {
          calls: [
            call(
              contract,
              { tool: studentUpdateToolName, section: 'input' },
              'repeat-update-input',
            ),
            prepare('replacement-prepare'),
          ],
        };
      }
      return { calls: [prepare('replacement-prepare')] };
    }
    const nestedStudentId = parseNestedStudentPrompt(text);
    if (nestedStudentId) {
      if (confirmed) {
        if (confirmed.toolName !== studentUpdateToolName || hasTool(studentUpdateToolName)) {
          throw new Error('Unexpected nested Student update continuation');
        }
        z.strictObject({ result: z.null() }).parse(confirmed.result);
        return { answer: 'Student training update acknowledged.' };
      }
      if (!hasTool(studentUpdateToolName) || !hasTool(studentViewToolName)) {
        throw new Error('Missing Student tools for the nested update');
      }
      const lookups = [studentUpdateToolName, studentViewToolName].flatMap(tool =>
        ['input', 'output'].map(section => ({
          name: contract,
          args: { tool, section },
          id: `nested-${tool}-${section}`,
        })),
      );
      if (resultFor('nested-skill') == null) {
        return {
          calls: [call(loadSkill, { skill: mutationSkill }, 'nested-skill'), ...lookups],
        };
      }
      z.object({
        skill: z.literal(mutationSkill),
        guidance: z
          .string()
          .includes('`required` array')
          .includes('Omit optional IDs for new children'),
      }).parse(resultFor('nested-skill'));
      for (const {
        args: { tool, section },
        id,
      } of lookups) {
        const { schema } = z
          .object({
            tool: z.literal(tool),
            section: z.literal(section),
            contractVersion: z.literal(1),
            schema: z.looseObject({}),
          })
          .parse(resultFor(id));
        if (tool === studentUpdateToolName && section === 'input') {
          const resolve = (node: object) =>
            resolveSchema(node, (schema.$defs as Record<string, object>) ?? {});
          const body = resolve(resolve(schema).properties.body);
          const record = resolve(resolve(body.properties.trainingRecords).items);
          const subject = resolve(resolve(record.properties.trainingRecordSubjects).items);
          for (const child of [record, subject]) {
            if (
              !child.properties.id ||
              child.required?.includes('id') ||
              child.additionalProperties !== false
            ) {
              throw new Error(
                'The nested Student update contract no longer declares optional child IDs',
              );
            }
          }
        }
      }
      const detail = resultFor('nested-student-view');
      if (detail == null) {
        return {
          calls: [call(studentViewToolName, { id: nestedStudentId }, 'nested-student-view')],
        };
      }
      if (resultFor('nested-student-update') != null) {
        throw new Error('The nested Student update did not stop for confirmation');
      }
      const { id, body } = parseNestedStudentUpdateDetail(detail);
      if (String(id) !== nestedStudentId || body.trainingRecords.length !== 1) {
        throw new Error('Unexpected Student detail for the nested update');
      }
      const args = nestedStudentUpdateInput.parse({
        params: { id },
        body: {
          ...body,
          trainingRecords: [...body.trainingRecords, nestedStudentExpectedTraining],
        },
      });
      return { calls: [call(studentUpdateToolName, args, 'nested-student-update')] };
    }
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
                links: [{ page: 'view', id: String(id) }],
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

export const chatImageReplacementFixture: IAiAgentFixture = {
  instanceName: '',
  siteId: 'admin',
  toolPolicy({ controller, action }) {
    if (controller === 'training-student.controller.student') {
      if (action === 'view') return { readOnly: true };
      if (action === 'update') {
        return { readOnly: false, accepts: args => acceptsStudentImageUpdate(args, true) };
      }
    }
    if (controller === 'a-image.controller.image') {
      if (action === 'getUploadPolicy') return { readOnly: true };
      if (action === 'uploadBase64') {
        return {
          readOnly: false,
          accepts: args =>
            args.imageScene === studentImageScene && imageUploadInput.safeParse(args).success,
        };
      }
    }
  },
  script(step) {
    const match = imageReplacePromptPattern.exec(step.text);
    if (match && (!match[2] || match[2] === 'prepare-ordering')) return chatFixture.script(step);
  },
};
