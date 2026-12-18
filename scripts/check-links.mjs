// Checks the links in the docs (README.md, CLAUDE.md, docs/*.md): every relative link must
// lead to a file, and every #anchor to a heading in it, as GitHub names headings. Links into
// memotag-api's docs on GitHub are checked against its checkout next to this repo (or API_DIR),
// and skipped with a note when there is none. With the checkout, the API's docs are read too,
// for their links into this repo's: renaming a heading here would break them, and only this
// check sees both. Run with `npm run docs:check`; CI runs it with both repos checked out.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repos = {
  'memotag-pwa': root,
  'memotag-api': resolve(process.env.API_DIR ?? resolve(root, '../memotag-api')),
};
/** A repo's README.md, CLAUDE.md and docs/*.md, as absolute paths; none without a checkout. */
const docsOf = (repo) =>
  existsSync(join(repo, 'docs'))
    ? [
        'README.md',
        'CLAUDE.md',
        ...readdirSync(join(repo, 'docs'))
          .filter((name) => name.endsWith('.md'))
          .map((name) => `docs/${name}`),
      ].map((name) => join(repo, name))
    : [];
const ownFiles = docsOf(root);
const inboundFiles = docsOf(repos['memotag-api']);

/** GitHub's anchor for a heading: lowercase, punctuation dropped, spaces as hyphens. */
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');

// Headings of these docs whose anchors other docs link to.
assert.equal(slug('When `i18n:check` fails'), 'when-i18ncheck-fails');
assert.equal(slug('Health checks and shutdown'), 'health-checks-and-shutdown');
assert.equal(slug('Install, offline and updates'), 'install-offline-and-updates');

/** The text with code blocks and inline code blanked out, keeping every line break. */
const withoutCode = (text) =>
  text.replace(/```[\s\S]*?```|`[^`\n]*`/g, (code) => code.replace(/[^\n]/g, ' '));

const anchorCache = new Map();
/** The anchors of a markdown file's headings; a repeated heading gets -1, -2, … as on GitHub. */
const anchorsOf = (file) => {
  if (!anchorCache.has(file)) {
    // Inline code stays in headings: GitHub keeps its text in the anchor.
    const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
    const anchors = new Set();
    for (const [, heading] of text.matchAll(/^#{1,6}\s+(.+)$/gm)) {
      const base = slug(heading.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1'));
      let anchor = base;
      for (let n = 1; anchors.has(anchor); n++) anchor = `${base}-${n}`;
      anchors.add(anchor);
    }
    anchorCache.set(file, anchors);
  }
  return anchorCache.get(file);
};

const problems = [];
const skipped = new Set();
for (const file of [...ownFiles, ...inboundFiles]) {
  const inbound = inboundFiles.includes(file);
  const name = relative(root, file).replaceAll('\\', '/');
  const text = withoutCode(readFileSync(file, 'utf8'));
  for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = match[1];
    const line = text.slice(0, match.index).split('\n').length;
    let path;
    const github = target.match(/^https:\/\/github\.com\/lucasdee\/([\w-]+)\/blob\/main\/(.+)$/);
    // The API's own links are its business: only those into this repo are checked there.
    if (inbound && github?.[1] !== 'memotag-pwa') continue;
    if (github) {
      const repo = repos[github[1]];
      if (!repo) continue;
      if (!existsSync(repo)) {
        skipped.add(github[1]);
        continue;
      }
      path = join(repo, github[2]);
    } else if (/^[a-z]+:/i.test(target)) {
      continue;
    } else {
      path = target.startsWith('#') ? file + target : join(dirname(file), target);
    }
    const [filePath, anchor] = path.split('#');
    if (!existsSync(filePath)) {
      problems.push(`${name}:${line}: ${target} leads to no file`);
    } else if (anchor && !statSync(filePath).isDirectory() && !anchorsOf(filePath).has(anchor)) {
      problems.push(`${name}:${line}: ${target} has no heading #${anchor}`);
    }
  }
}

for (const repo of skipped) {
  console.log(`Links into ${repo} were not checked: no checkout at ${relative(root, repos[repo])}`);
}
for (const problem of problems) console.error(problem);
console.log(
  `${ownFiles.length} files checked, and ${inboundFiles.length} of memotag-api's for links here: ` +
    `${problems.length} broken link(s)`,
);
process.exitCode = problems.length > 0 ? 1 : 0;
