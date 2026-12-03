import { createOpenAI } from '@ai-sdk/openai';
import { asSchema } from 'ai';
import assert from 'node:assert/strict';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { runWithZodQueryCoercion } from 'vona';
import {
  chatImagePrepareInputSchema,
  chatImagePrepareSchema,
  prepareImageToolName,
} from 'vona-module-cabloy-ai/testing';

const ordinaryInput = asSchema(chatImagePrepareSchema);

test('OpenAI Responses warns about the ordinary image tool schema but not its projection', async () => {
  const baseURL = 'https://openai.invalid/v1';
  const model = createOpenAI({
    apiKey: 'offline-test',
    baseURL,
    fetch: async (input, init) => {
      const request = new Request(input, init);
      assert.equal(request.url, `${baseURL}/responses`);
      const body = await request.json();
      assert.equal(body.tools?.[0]?.name, prepareImageToolName);
      return Response.json({ id: 'resp_offline', created_at: 0, output: [] });
    },
  }).responses('gpt-4o');

  async function propertyNamesWarnings(schema: typeof ordinaryInput) {
    const { warnings } = await model.doGenerate({
      prompt: [{ role: 'user', content: [{ type: 'text', text: 'Prepare an image.' }] }],
      tools: [
        { type: 'function', name: prepareImageToolName, inputSchema: await schema.jsonSchema },
      ],
    });
    return warnings
      .filter(warning => 'feature' in warning && warning.feature === 'JSON Schema propertyNames')
      .map(warning => warning.type);
  }

  // The adapter strips the keyword in either request, so check the structured warning itself.
  assert.deepEqual(await propertyNamesWarnings(ordinaryInput), ['compatibility']);
  assert.deepEqual(await propertyNamesWarnings(chatImagePrepareInputSchema), []);
});

test('the image tool declaration removes only the two string-only propertyNames constraints', async () => {
  const expected = structuredClone(await ordinaryInput.jsonSchema);
  assert.equal(removeStringOnlyPropertyNames(expected), 2);
  assert.deepEqual(await chatImagePrepareInputSchema.jsonSchema, expected);
});

function removeStringOnlyPropertyNames(node: unknown): number {
  if (node === null || typeof node !== 'object') return 0;
  let removed = 0;
  if ('propertyNames' in node && isDeepStrictEqual(node.propertyNames, { type: 'string' })) {
    delete node.propertyNames;
    removed++;
  }
  for (const value of Object.values(node)) removed += removeStringOnlyPropertyNames(value);
  return removed;
}

test('the projected image tool schema preserves Zod validation', async () => {
  const upload = { imageScene: 'student-photo' };
  const create = {
    tool: 'training-student_student_create',
    field: 'photo',
    args: { body: { tags: ['portrait', { accepted: true, crop: [12, null] }] } },
  };
  const replace = {
    tool: 'training-student_student_update',
    view: 'training-student_student_view',
    field: 'photo',
    id: '123',
  };
  const validate = chatImagePrepareInputSchema.validate;
  assert.ok(validate);

  const valid = {
    'upload only': upload,
    'nested create JSON': { ...upload, create },
    'replacement with a string ID': { ...upload, replace },
    'replacement with a numeric ID': { ...upload, replace: { ...replace, id: 123 } },
  };
  for (const [label, input] of Object.entries(valid)) {
    const parsed = runWithZodQueryCoercion(false, () => chatImagePrepareSchema.safeParse(input));
    const result = await runWithZodQueryCoercion(false, () => validate(input));
    assert.ok(parsed.success && result.success, label);
    assert.deepEqual(result.value, parsed.data, label);
    assert.deepEqual(result.value, input, label);
  }

  const invalid = {
    'missing image scene': {},
    'unexpected outer field': { ...upload, extra: true },
    'unexpected create field': { ...upload, create: { ...create, extra: true } },
    'unexpected replacement field': { ...upload, replace: { ...replace, extra: true } },
    'non-JSON nested create value': { ...upload, create: { ...create, args: { body: [1n] } } },
    'invalid replacement ID': { ...upload, replace: { ...replace, id: '01' } },
    'create and replace together': { ...upload, create, replace },
  };
  for (const [label, input] of Object.entries(invalid)) {
    const parsed = runWithZodQueryCoercion(false, () => chatImagePrepareSchema.safeParse(input));
    const result = await runWithZodQueryCoercion(false, () => validate(input));
    assert.equal(parsed.success, false, label);
    assert.equal(result.success, false, label);
  }
});
