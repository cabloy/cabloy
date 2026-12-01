import type { ValidateFunction } from 'ajv';

import { Ajv } from 'ajv';
import formatsPlugin from 'ajv-formats';
import { Ajv2019 } from 'ajv/dist/2019.js';
import { Ajv2020 } from 'ajv/dist/2020.js';

import type { ToolSchema } from './controllerToolSchema.ts';

const options = { strict: false, validateFormats: true, validateSchema: false, allErrors: true };
let draft2020: Ajv2020 | undefined;
let draft2019: Ajv2019 | undefined;
let draft7: Ajv | undefined;

function withFormats<T extends Ajv | Ajv2019 | Ajv2020>(engine: T): T {
  // The CJS plugin assigns both module.exports and its .default to the same function.
  formatsPlugin.default(engine);
  return engine;
}

// Keep the existing Controller Tool validation dialects and settings without a protocol SDK.
export function compileControllerToolSchema(schema: ToolSchema): ValidateFunction {
  const declared =
    typeof schema.$schema === 'string'
      ? schema.$schema.replace(/#$/, '').replace(/^http:\/\//, 'https://')
      : undefined;
  let engine: Ajv2020 | Ajv2019 | Ajv;
  switch (declared) {
    case undefined:
    case 'https://json-schema.org/draft/2020-12/schema':
      engine = draft2020 ??= withFormats(new Ajv2020(options));
      break;
    case 'https://json-schema.org/draft/2019-09/schema':
      engine = draft2019 ??= withFormats(new Ajv2019(options));
      break;
    case 'https://json-schema.org/draft-07/schema':
    case 'https://json-schema.org/draft-06/schema':
      engine = draft7 ??= withFormats(new Ajv(options));
      break;
    default:
      throw new Error('Unsupported Controller Tool JSON Schema dialect');
  }
  const existing = typeof schema.$id === 'string' ? engine.getSchema(schema.$id) : undefined;
  return existing ?? engine.compile(schema);
}
