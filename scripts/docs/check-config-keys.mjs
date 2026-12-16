// DOC-12: every field of WidgetConfig (packages/widget/src/types/widget.ts)
// must be documented in the config references, in their English and their
// German half. Run: pnpm docs:check (CI, PR workflow).

import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SOURCE = 'packages/widget/src/types/widget.ts';
const DOCS = ['docs/configuration.md', 'packages/widget/README.md'];
/** Where the German half of a bilingual doc starts. */
const DE_ANCHOR = '<a id="-deutsch"></a>';

/** Field names of `interface WidgetConfig`, read with the TypeScript parser. */
export function configKeys(source) {
  const file = ts.createSourceFile('widget.ts', source, ts.ScriptTarget.Latest);
  const decl = file.statements.find(
    (s) => ts.isInterfaceDeclaration(s) && s.name.text === 'WidgetConfig',
  );
  if (!decl) throw new Error(`interface WidgetConfig not found in ${SOURCE}`);
  return decl.members.flatMap((m) => (m.name ? [m.name.getText(file)] : []));
}

/** Keys whose `code` form is missing from a half of `markdown` ("key (DE)"). */
export function missingKeys(keys, markdown) {
  const at = markdown.indexOf(DE_ANCHOR);
  const halves =
    at < 0
      ? [['', markdown]]
      : [
          ['EN', markdown.slice(0, at)],
          ['DE', markdown.slice(at)],
        ];
  return halves.flatMap(([lang, text]) =>
    keys.filter((k) => !text.includes('`' + k + '`')).map((k) => (lang ? `${k} (${lang})` : k)),
  );
}

async function main() {
  const keys = configKeys(await readFile(resolve(root, SOURCE), 'utf8'));
  let failed = false;
  for (const doc of DOCS) {
    const missing = missingKeys(keys, await readFile(resolve(root, doc), 'utf8'));
    if (missing.length) {
      failed = true;
      console.error(`${doc}: WidgetConfig fields not documented: ${missing.join(', ')}`);
    }
  }
  if (failed) process.exit(1);
  console.log(`config docs: all ${keys.length} WidgetConfig fields in ${DOCS.join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
