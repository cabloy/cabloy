import { createReadStream } from 'node:fs';
import { glob, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';

const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const maxHeaderBytes = 8192;
const skillMetadata = z.object({
  name: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .max(64),
  description: z.string().trim().min(1),
});

function parseHeader(source: string) {
  const match = frontmatter.exec(source);
  if (!match) throw new Error('CHAT_SKILL_INVALID');
  return {
    metadata: skillMetadata.parse(parse(match[1], { maxAliasCount: 0 })),
    bodyOffset: match[0].length,
  };
}

async function readMetadata(path: string, signal: AbortSignal) {
  // Discovery needs only the bounded frontmatter, not the full guidance.
  let prefix = '';
  for await (const chunk of createReadStream(path, {
    encoding: 'utf8',
    end: maxHeaderBytes - 1,
    signal,
  })) {
    prefix += chunk;
  }
  return parseHeader(prefix).metadata;
}

export async function discoverChatSkills(
  defaultRoot: string,
  skillPaths: readonly string[] | undefined,
  signal: AbortSignal,
) {
  const paths = skillPaths?.length ? [...skillPaths] : [];
  if (!paths.length) {
    for await (const relativePath of glob('*/SKILL.md', { cwd: defaultRoot })) {
      paths.push(join(defaultRoot, relativePath));
    }
  }
  const skills = new Map<string, { name: string; description: string; path: string }>();
  for (const path of paths) {
    const metadata = await readMetadata(path, signal).catch(error => {
      signal.throwIfAborted();
      throw new Error('CHAT_SKILL_INVALID', { cause: error });
    });
    if (skills.has(metadata.name)) throw new Error('CHAT_SKILL_DUPLICATE_NAME');
    skills.set(metadata.name, { ...metadata, path });
  }
  return new Map(Array.from(skills).toSorted(([a], [b]) => a.localeCompare(b)));
}

export async function readChatSkillGuidance(path: string, name: string, signal: AbortSignal) {
  const source = await readFile(path, { encoding: 'utf8', signal });
  const { metadata, bodyOffset } = parseHeader(source);
  const body = source.slice(bodyOffset).trim();
  if (metadata.name !== name || !body) throw new Error('CHAT_SKILL_INVALID');
  return body;
}
