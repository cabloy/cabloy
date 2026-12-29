const SUPPORTED_LANGUAGES = new Set(['zh', 'en']);

function frontMatter(readme) {
  const match = readme.match(/^---[ \t]*(?:\r\n|\n)([\s\S]*?)(?:\r\n|\n)---[ \t]*(?:\r\n|\n|$)/);
  return match ? match[1] : null;
}

export function parseSpecLanguage(readme, { allowLegacy = true } = {}) {
  const yaml = frontMatter(readme);
  if (yaml === null) {
    if (!allowLegacy) {
      throw new Error('Missing required README specLanguage; expected `zh` or `en`.');
    }
    let cjk = 0;
    let latin = 0;
    for (const character of readme) {
      if (/\p{Script=Han}/u.test(character)) cjk++;
      if (/[A-Z]/i.test(character)) latin++;
    }
    const language = cjk > latin / 3 ? 'zh' : 'en';
    return {
      language,
      source: 'legacy-heuristic',
      warning: 'README is missing specLanguage; legacy character-count fallback was used.',
    };
  }

  const matches = [...yaml.matchAll(/^specLanguage\s*:\s*([^\s#]+)\s*(?:#.*)?$/gim)];
  if (matches.length === 0) {
    throw new Error('Missing required README specLanguage; expected `zh` or `en`.');
  }
  if (matches.length > 1) {
    throw new Error('README contains multiple specLanguage declarations.');
  }
  const language = matches[0][1].trim().toLowerCase();
  if (!SUPPORTED_LANGUAGES.has(language)) {
    throw new Error(
      `Unsupported specLanguage ${JSON.stringify(language)}; expected \`zh\` or \`en\`.`,
    );
  }
  return { language, source: 'readme' };
}

export const SPEC_LANGUAGES = Object.freeze(['zh', 'en']);
