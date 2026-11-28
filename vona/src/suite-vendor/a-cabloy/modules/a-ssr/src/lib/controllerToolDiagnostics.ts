import type { IQueryPolicy } from 'vona-module-a-orm';

interface IQueryDiagnosticInput {
  policy: IQueryPolicy;
  namedFilters: readonly string[];
  value: unknown;
}

type QueryShape =
  | { field: string; op: string }
  | { relation: string; op: string; where?: QueryShape }
  | { and: QueryShape[] }
  | { or: QueryShape[] }
  | { not: QueryShape }
  | { truncated: true };

const controlNames = new Set(['where', 'orders', 'pageNo', 'pageSize', 'groups', 'aggrs']);

/** Only validated query structure is retained; operands never enter diagnostics. */
export function summarizeToolQueries(inputs: IQueryDiagnosticInput[]) {
  let remaining = 32;
  let truncated = inputs.length > 8;
  const trim = (): QueryShape => {
    truncated = true;
    return { truncated: true };
  };
  const queries = inputs.slice(0, 8).map(({ policy, namedFilters, value }) => {
    const query = value as Record<string, unknown> | undefined;
    const names = namedFilters.filter(
      name => !controlNames.has(name) && query?.[name] !== undefined,
    );
    if (names.length > 16 || names.some(name => name.length > 64)) truncated = true;
    const projectChild = (node: any, relation: any, depth: number): QueryShape => {
      if (remaining-- <= 0 || depth > 6 || !node || typeof node !== 'object') return trim();
      if ('and' in node || 'or' in node) {
        const key = 'and' in node ? 'and' : 'or';
        if (!Array.isArray(node[key])) return trim();
        return {
          [key]: node[key].map((child: any) => projectChild(child, relation, depth + 1)),
        } as QueryShape;
      }
      if ('not' in node) return { not: projectChild(node.not, relation, depth + 1) };
      const field = Object.keys(relation.fields).find(name => name === node.field);
      const op =
        field &&
        relation.fields[field].operators.find((candidate: string) => candidate === node.op);
      if (!field || !op || field.length > 64) return trim();
      return { field, op };
    };
    const project = (node: any, depth: number): QueryShape => {
      if (remaining-- <= 0 || depth > 6 || !node || typeof node !== 'object') return trim();
      if ('and' in node || 'or' in node) {
        const key = 'and' in node ? 'and' : 'or';
        if (!Array.isArray(node[key])) return trim();
        const children: QueryShape[] = [];
        for (const child of node[key]) {
          if (remaining <= 0) {
            children.push(trim());
            break;
          }
          children.push(project(child, depth + 1));
        }
        return key === 'and' ? { and: children } : { or: children };
      }
      if ('not' in node) return { not: project(node.not, depth + 1) };
      if ('relation' in node) {
        const relation = policy.relations?.[node.relation];
        if (!relation || !['exists', 'notExists'].includes(node.op)) return trim();
        return {
          relation: node.relation,
          op: node.op,
          ...(node.where === undefined
            ? {}
            : { where: projectChild(node.where, relation, depth + 1) }),
        };
      }
      const field = Object.keys(policy.fields).find(name => name === node.field);
      const op = field && policy.fields[field].operators.find(op => op === node.op);
      if (!field || !op || field.length > 64) return trim();
      return { field, op };
    };
    return {
      namedFilters: names.filter(name => name.length <= 64).slice(0, 16),
      ...(query?.where === undefined ? {} : { where: project(query.where, 1) }),
    };
  });
  // Bound the whole projection too, including unusually large server-owned names.
  if (JSON.stringify(queries).length > 4096) return { queries: [], truncated: true };
  return { queries, ...(truncated ? { truncated: true } : {}) };
}
