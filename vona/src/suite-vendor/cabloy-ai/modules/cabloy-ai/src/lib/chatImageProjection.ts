import type { IControllerToolEntry, ToolSchema } from 'vona-module-a-ssr';

import { deepExtend } from 'vona';
import { resolveSchema } from 'vona-module-a-ssr';

import type { TypeChatToolPayload } from './chatProposal.ts';

type JsonValue = TypeChatToolPayload[string];
type Definitions = Record<string, ToolSchema>;
type Shape = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

function incomplete(): never {
  throw new Error('Incomplete or unsupported Chat image update projection');
}

function own<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
}

function resolveNode(
  raw: ToolSchema,
  defs: Definitions,
  ancestors = new Set<ToolSchema>(),
): ToolSchema {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || ancestors.has(raw)) incomplete();
  const resolved = resolveSchema(raw, defs);
  if (resolved.allOf === undefined) return resolved;
  // The OpenAPI generator uses allOf to add metadata to a referenced schema. Do not
  // flatten independent structural intersections: admission may differ between branches.
  const { allOf, ...outer } = resolved;
  if (!Array.isArray(allOf) || !allOf.length) incomplete();
  const next = new Set(ancestors).add(raw);
  const parts = [...allOf.map(part => resolveNode(part, defs, next)), outer];
  const structural = ['type', 'properties', 'items', 'required', 'anyOf', 'oneOf', 'const', 'enum'];
  if (parts.filter(part => structural.some(key => Object.hasOwn(part, key))).length > 1)
    incomplete();
  return {
    ...Object.assign({}, ...parts),
    rest: deepExtend({}, ...parts.map(part => part.rest)),
    readOnly: parts.some(part => part.readOnly === true),
  };
}

function isReadonly(schema: ToolSchema, scene: string | undefined): boolean {
  const rest = schema.rest;
  const form =
    scene === 'form-view' || scene === 'form-create' || scene === 'filter' ? rest?.form : undefined;
  const overlay = scene ? own<{ readonly?: boolean }>(rest, scene) : undefined;
  return (
    schema.readOnly === true || (overlay?.readonly ?? form?.readonly ?? rest?.readonly) === true
  );
}

function shapeOf(value: unknown): Shape {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const type = typeof value;
  switch (type) {
    case 'object':
      if (
        Object.getPrototypeOf(value) === Object.prototype ||
        Object.getPrototypeOf(value) === null
      ) {
        return 'object';
      }
      break;
    case 'number':
      if (Number.isFinite(value)) return 'number';
      break;
    case 'boolean':
    case 'string':
      return type;
  }
  return incomplete();
}

function shapeFor(
  schema: ToolSchema,
  defs: Definitions,
  value: unknown,
  shape: Shape,
  ancestors = new Set<ToolSchema>(),
): ToolSchema | undefined {
  if (ancestors.has(schema)) incomplete();
  // Support nullable objects/arrays and scalar unions (such as table identities),
  // but never guess between multiple possible structural branches.
  if (schema.anyOf || schema.oneOf) {
    if ((schema.anyOf && schema.oneOf) || schema.properties || schema.items) incomplete();
    const next = new Set(ancestors).add(schema);
    const branches = (schema.anyOf ?? schema.oneOf) as ToolSchema[];
    if (!Array.isArray(branches) || !branches.length) incomplete();
    const matches = branches.flatMap(raw => {
      if (next.has(raw)) incomplete();
      const branch = shapeFor(resolveNode(raw, defs), defs, value, shape, next);
      return branch ? [branch] : [];
    });
    if (!matches.length) return;
    if (shape !== 'object' && shape !== 'array') return schema;
    if (matches.length !== 1) incomplete();
    const match = matches[0];
    return { ...match, rest: deepExtend({}, match.rest, schema.rest) };
  }
  const types: unknown[] = [schema.type].flat();
  if (
    schema.type !== undefined &&
    !types.includes(shape) &&
    !(shape === 'number' && types.includes('integer') && Number.isInteger(value))
  ) {
    return;
  }
  if (Object.hasOwn(schema, 'const') && schema.const !== value) return;
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) return;
  if ((shape === 'object' && !schema.properties) || (shape === 'array' && !schema.items)) return;
  if (schema.type === undefined && !Object.hasOwn(schema, 'const') && !Array.isArray(schema.enum))
    return;
  return schema;
}

export function projectChatImageUpdateBody(
  entry: IControllerToolEntry,
  read: IControllerToolEntry,
  detail: Record<string, unknown>,
  field: string,
): TypeChatToolPayload | undefined {
  const input = entry.inputContract;
  const output = read.outputContract;
  const writeDefs: Definitions = Object.assign(Object.create(null), input.$defs);
  const readDefs: Definitions = Object.assign(Object.create(null), output.$defs);
  const path = entry.bodyArgumentPath;
  if (!path) return;
  try {
    const root = resolveNode(input, writeDefs);
    const body = path.length
      ? resolveNode(own<ToolSchema>(root.properties, path[0])!, writeDefs)
      : root;
    const view = resolveNode(output, readDefs);
    if (shapeOf(detail) !== 'object' || body.type !== 'object' || view.type !== 'object') return;
    return projectObject(detail, body, view, body.rest?.schemaScene, false, field);
  } catch {
    // A fail-closed preflight or continuation never guesses missing aggregate state.
    return;
  }

  function projectObject(
    value: Record<string, unknown>,
    body: ToolSchema,
    view: ToolSchema,
    scene: string | undefined,
    arrayItem: boolean,
    imageField?: string,
  ): TypeChatToolPayload {
    const writes = body.properties as Record<string, ToolSchema> | undefined;
    const reads = view.properties as Record<string, ToolSchema> | undefined;
    if (!writes || !reads || own(value, 'deleted') === true) incomplete();
    if (imageField !== undefined && !own(writes, imageField)) incomplete();
    // Sending a collection row without its existing identity can create a duplicate.
    const writeId = own(writes, 'id');
    if (
      arrayItem &&
      own(reads, 'id') &&
      (!writeId || isReadonly(resolveNode(writeId, writeDefs), scene))
    ) {
      incomplete();
    }
    const writeRequired = new Set<string>(body.required ?? []);
    const readRequired = new Set<string>(view.required ?? []);
    if ([...writeRequired].some(key => !own(writes, key))) incomplete();
    const props: [string, JsonValue][] = [];
    for (const [key, raw] of Object.entries(writes)) {
      const write = resolveNode(raw, writeDefs);
      if (isReadonly(write, scene)) {
        if (key === imageField) incomplete();
        continue;
      }
      const present = Object.hasOwn(value, key);
      const current = own(value, key);
      const read = own(reads, key);
      // Vona's optional mutate-only controls may be absent from a detail DTO. An
      // array row must retain its admitted ID; a singleton may be keyed by its parent.
      if (!read) {
        if (
          !present &&
          !writeRequired.has(key) &&
          !readRequired.has(key) &&
          (key === 'deleted' || (key === 'id' && !arrayItem && imageField === undefined))
        ) {
          continue;
        }
        incomplete();
      }
      const source = resolveNode(read, readDefs);
      if (!present) {
        if (
          readRequired.has(key) ||
          (key !== imageField && (writeRequired.has(key) || key === 'id'))
        ) {
          incomplete();
        }
        continue;
      }
      if (key === imageField) {
        const shape = shapeOf(current);
        if (
          !['string', 'number', 'null'].includes(shape) ||
          !shapeFor(source, readDefs, current, shape)
        ) {
          incomplete();
        }
        continue;
      }
      if (key === 'deleted' && current !== false) incomplete();
      if (
        key === 'id' &&
        !(typeof current === 'number' || (typeof current === 'string' && current.length > 0))
      ) {
        incomplete();
      }
      props.push([key, projectValue(current, write, source, scene, false)]);
    }
    return Object.fromEntries(props);
  }

  function projectValue(
    value: unknown,
    write: ToolSchema,
    read: ToolSchema,
    inheritedScene: string | undefined,
    arrayItem: boolean,
  ): JsonValue {
    const shape = shapeOf(value);
    const body = shapeFor(write, writeDefs, value, shape);
    const view = shapeFor(read, readDefs, value, shape);
    if (!body || !view) incomplete();
    const scene = body.rest?.schemaScene ?? inheritedScene;
    if (shape === 'object')
      return projectObject(value as TypeChatToolPayload, body, view, scene, arrayItem);
    if (shape === 'array') {
      if (body.prefixItems || view.prefixItems) incomplete();
      const itemWrite = resolveNode(body.items, writeDefs);
      const itemRead = resolveNode(view.items, readDefs);
      const values = value as unknown[];
      const items: JsonValue[] = [];
      for (let index = 0; index < values.length; index++) {
        if (!Object.hasOwn(values, index)) incomplete();
        items.push(projectValue(values[index], itemWrite, itemRead, scene, true));
      }
      return items;
    }
    return value as string | number | boolean | null;
  }
}
