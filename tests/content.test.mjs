import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm, readFile } from "node:fs/promises";
import path from "node:path";
import { compileContent, githubRepository } from "../tools/lib/content.mjs";
import { renderMarkdown } from "../tools/lib/markdown.mjs";
import { projectRoot } from "../tools/build.mjs";

async function fixture(t) {
  await mkdir(path.join(projectRoot, "tmp"), { recursive: true });
  const root = await mkdtemp(path.join(projectRoot, "tmp/content-test-"));
  await Promise.all(
    ["posts", "ideas", "projects"].map((kind) => mkdir(path.join(root, kind))),
  );
  await writeFile(path.join(root, "projects/repos.txt"), "");
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}
test("new assets become articles, categories, dates and GitHub projects without code changes", async (t) => {
  const root = await fixture(t);
  await writeFile(
    path.join(root, "posts/new-topic.md"),
    '---\ntitle: A new subject\ncategory: 新分类\ndate: "2026-10-18"\n---\n\n## A new section\n\n**Independent content**, with an image ![diagram](/media/example.png).',
  );
  await writeFile(
    path.join(root, "ideas/new-thought.md"),
    '---\ntitle: 新想法\ncategory: 新分类\ndate: "2026-10-18"\n---\n\n今天记录的一件事。',
  );
  await writeFile(path.join(root, "projects/example.md"), '---\ntitle: My project\ndate: "2026-10-18"\ndescription: A small demo\nlink: https://github.com/yorick/example\n---\n\nWhy I made it.');
  const result = await compileContent(root);
  assert.equal(result.posts[0].slug, "new-topic");
  assert.equal(result.posts[0].category, "新分类");
  assert.match(result.posts[0].html, /<strong>Independent content<\/strong>/);
  assert.equal(result.posts[0].sections[0].title, "A new section");
  assert.match(result.posts[0].html, /src="\/media\/example.png"/);
  assert.equal(result.ideas[0].date, "2026-10-18");
  assert.equal(result.ideas[0].category, "新分类");
  assert.equal(result.projects[0].link, "https://github.com/yorick/example");
  assert.equal(result.projects[0].title, "My project");
});
test("drafts stay unpublished and invalid metadata reports the source file", async (t) => {
  const root = await fixture(t);
  await writeFile(
    path.join(root, "posts/private.md"),
    "---\ndraft: true\n---\n\nThis must not be published.",
  );
  assert.equal((await compileContent(root)).posts.length, 0);
  await writeFile(
    path.join(root, "ideas/bad-date.md"),
    '---\ndate: "2026-02-31"\n---\n\nBad date.',
  );
  await assert.rejects(
    compileContent(root),
    /ideas\/bad-date.md.*valid YYYY-MM-DD/,
  );
});
test("duplicate lesson mappings and unsafe project links are rejected", async (t) => {
  const root = await fixture(t);
  for (const name of ["one", "two"])
    await writeFile(
      path.join(root, `posts/${name}.md`),
      '---\ntitle: Title\ndate: "2026-10-17"\nlesson: 1\n---\n\nContent.',
    );
  await assert.rejects(compileContent(root), /Each lesson/);
  assert.throws(() => githubRepository("javascript:alert(1)"), /HTTPS/);
  assert.throws(
    () => githubRepository("https://github.com/owner/repo/issues"),
    /repository link/,
  );
});
test("Markdown supports tables and allowed components while escaping scripts and unsafe links", () => {
  const result = renderMarkdown(
    "## One\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```component\nupload-demo\n```",
    "article",
  );
  assert.ok(!result.html.includes("<script>"));
  assert.ok(!result.html.includes('href="javascript:'));
  assert.match(result.html, /<div class="resume-table"><table>/);
  assert.match(result.html, /class="upload-demo"/);
  assert.equal(result.sections[0].id, "article-0");
  assert.throws(
    () => renderMarkdown("```component\nrun-any-code\n```"),
    /Unknown content component/,
  );
});

test("only curated project Markdown is published", async (t) => {
  const root = await fixture(t);
  await writeFile(path.join(root, "projects/github.json"), JSON.stringify({ projects: [{github:"https://github.com/yorick/example"}] }));
  await writeFile(path.join(root, "projects/repos.txt"), "https://github.com/yorick/example\n");
  assert.equal((await compileContent(root)).projects.length, 0);
  await writeFile(path.join(root, "projects/demo.md"), '---\ntitle: Demo\ndate: "2026-10-18"\ndescription: A curated experiment\nlink: https://example.com/demo\n---\n\nThe design and lessons.');
  assert.equal((await compileContent(root)).projects.length, 1);
});

test('uploaded documents support nested Chinese filenames and safe download links', async (t) => {
  const root = await fixture(t);
  await mkdir(path.join(root, 'files/研究'), { recursive: true });
  await writeFile(path.join(root, 'files/研究/我的体会 (新版).pdf'), '%PDF-1.4');
  const { posts } = await compileContent(root);
  assert.equal(posts[0].category, '资料');
  assert.equal(posts[0].title, '我的体会 (新版)');
  assert.match(posts[0].html, /href="\/files\//);
  assert.ok(!posts[0].html.includes('href="javascript:'));
  await writeFile(path.join(root, 'files/unknown.exe'), 'not publishable');
  await assert.rejects(compileContent(root), /unsupported document type/);
});

test('standalone source builds new content without personal pages, excludes drafts, removes obsolete files, and keeps the last build on failure', async (t) => {
  const { exportSource } = await import('../tools/lib/publish-source.mjs');
  const { buildSite } = await import('../tools/build.mjs');
  const { access, appendFile, unlink } = await import('node:fs/promises');
  const root = await fixture(t);
  const standalone = path.join(root, 'standalone');
  await exportSource(projectRoot, standalone);
  await writeFile(path.join(standalone, 'content/posts/integration-note.md'), '---\ntitle: 新内容回归\ndate: "2026-10-31"\ncategory: 心得\n---\n\n## 新章节\n\n正文内容');
  await writeFile(path.join(standalone, 'content/ideas/integration-idea.md'), '---\ntitle: 新想法回归\ndate: "2026-10-31"\n---\n\n想法正文');
  await writeFile(path.join(standalone, 'content/posts/local-draft.md'), '---\ndraft: true\n---\n\nPrivate draft sentinel');
  await mkdir(path.join(standalone, 'content/files'), { recursive: true });
  await writeFile(path.join(standalone, 'content/files/test.pdf'), '%PDF-1.4');
  const site = await buildSite({ root: standalone });
  assert.ok(site.posts.some(post => post.title === '新内容回归'));
  assert.ok(site.ideas.some(idea => idea.title === '新想法回归'));
  await assert.rejects(access(path.join(standalone, "dist/content/resume.json")), { code: "ENOENT" });
  assert.equal(site.about, undefined);
  assert.ok(!JSON.stringify(site).includes('Private draft sentinel'));
  await access(path.join(standalone, 'dist/files/test.pdf'));
  const exported = path.join(root, 'exported');
  await exportSource(standalone, exported);
  await assert.rejects(access(path.join(exported, 'content/posts/local-draft.md')), { code: 'ENOENT' });
  await assert.rejects(access(path.join(exported, 'research')), { code: 'ENOENT' });
  await unlink(path.join(standalone, 'content/files/test.pdf'));
  await buildSite({ root: standalone });
  await assert.rejects(access(path.join(standalone, 'dist/files/test.pdf')), { code: 'ENOENT' });
  const previous = await readFile(path.join(standalone, 'dist/content/site.json'), 'utf8');
  await writeFile(path.join(standalone, 'content/posts/broken.md'), '---\ndate: impossible\n---\n\nBroken');
  await assert.rejects(buildSite({ root: standalone }), /broken.md/);
  assert.equal(await readFile(path.join(standalone, 'dist/content/site.json'), 'utf8'), previous);
});

test("writing keeps category filtering and newest order without tags or course promotion", async () => {
  const { filterPosts, writingPage, articlePage } = await import('../src/pages/writing.js');
  const posts = [
    {slug:'older', title:'融资', date:'2026-10-01', category:'商业', tags:['融资'], sections:[]},
    {slug:'other', title:'技术', date:'2026-10-30', category:'技术', sections:[]},
    {slug:'newer', title:'产品', date:'2026-10-31', category:'商业', sections:[]},
  ];
  assert.deepEqual(filterPosts(posts, '商业').map(p => p.slug), ['newer', 'older']);
  assert.deepEqual(filterPosts(posts, '商业', '融资').map(p => p.slug), ['older']);
  assert.deepEqual(filterPosts(posts).map(p => p.slug), ['newer', 'other', 'older']);
  assert.equal(filterPosts(posts, '商业', '不存在').length, 0);
  const page = writingPage(posts);
  assert.match(page, /文章分类/);
  assert.doesNotMatch(page, /文章标签|data-tag|路人|course/);
  assert.doesNotMatch(articlePage(posts, 'older'), /post-tags|浏览课程目录/);
});
