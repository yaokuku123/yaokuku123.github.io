import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { documents } from "./documents.mjs";
import { renderMarkdown, plainText } from "./markdown.mjs";

async function markdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) =>
      entry.isDirectory()
        ? markdownFiles(path.join(directory, entry.name))
        : entry.name.endsWith(".md")
          ? [path.join(directory, entry.name)]
          : [],
    ),
  );
  return nested.flat().sort();
}
function assert(condition, message) {
  if (!condition) throw Error(message);
}
function text(value, name, fallback = "") {
  if (value === undefined) return fallback;
  assert(typeof value === "string", `${name} must be a string`);
  return value.trim();
}
function date(value) {
  const result =
    value instanceof Date
      ? value.toISOString().slice(0, 10)
      : text(value, "date");
  assert(
    /^\d{4}-\d{2}-\d{2}$/.test(result) &&
      new Date(result + "T00:00:00Z").toISOString().slice(0, 10) === result,
    "date must be a valid YYYY-MM-DD date",
  );
  return result;
}
export function githubRepository(value) {
  const url = new URL(value);
  assert(
    url.protocol === "https:" && url.hostname === "github.com",
    "Project links must be HTTPS github.com repository URLs",
  );
  const pieces = url.pathname
    .replace(/\/$/, "")
    .replace(/\.git$/, "")
    .split("/")
    .filter(Boolean);
  assert(
    pieces.length === 2 &&
      pieces.every((piece) => /^[a-zA-Z0-9_.-]+$/.test(piece)),
    "Use a repository link: https://github.com/owner/repo",
  );
  return {
    github: `https://github.com/${pieces.join("/")}`,
    slug: pieces.join("--").toLowerCase(),
    title: pieces.join("/"),
  };
}
async function collection(root, kind) {
  const records = [];
  for (const file of await markdownFiles(path.join(root, kind))) {
    try {
      const source = await readFile(file, "utf8");
      assert(
        !source.startsWith("---") || source.split(/\r?\n/)[0] === "---",
        "Use plain YAML front matter delimited by ---",
      );
      const { data, content } = matter(source);
      assert(
        data.draft === undefined || typeof data.draft === "boolean",
        "draft must be true or false",
      );
      if (data.draft === true) continue;
      const slug = path.basename(file, ".md");
      assert(
        /^[a-z0-9][a-z0-9-]*$/.test(slug),
        "Use lowercase English letters, numbers and hyphens in filenames",
      );
      assert(
        data.example === undefined || typeof data.example === "boolean",
        "example must be true or false",
      );
      const rendered = renderMarkdown(content, `${kind}-${slug}`);
      const common = {
        slug,
        html: rendered.html,
        sections: rendered.sections,
        searchText: plainText(content),
        example: data.example === true,
        order: Number(data.order || 0),
      };
      assert(Number.isFinite(common.order), "order must be a number");
      if (kind === "projects") {
        const title = text(data.title, "title");
        const desc = text(data.description ?? data.desc, "description");
        assert(title && desc && content.trim(), "Project requires title, description and body");
        const link = text(data.link ?? data.github, "link");
        if (link) assert(new URL(link).protocol === "https:", "Project link must use HTTPS");
        assert(data.tags === undefined || (Array.isArray(data.tags) && data.tags.every(tag => typeof tag === "string")), "tags must be a list of text");
        records.push({ ...common, title, desc, date: date(data.date), category: text(data.category, "category", "实践"), link, tags: data.tags || [], status: text(data.status, "status", "实践") });
      } else {
        const title = text(
          data.title,
          "title",
          plainText(content).slice(0, 60),
        );
        assert(title, "title cannot be empty");
        const record = {
          ...common,
          title,
          date: date(data.date),
          category: text(
            data.category,
            "category",
            kind === "posts" ? "笔记" : "记录",
          ),
        };
        if (kind === "posts") {
          assert(data.tags === undefined || (Array.isArray(data.tags) && data.tags.every(tag => typeof tag === "string")), "tags must be a list of text");
          record.tags = [...new Set((data.tags || []).map(tag => tag.trim()).filter(Boolean))];
          record.desc = text(
            data.description ?? data.desc,
            "description",
            plainText(content).slice(0, 140),
          );
          record.label = text(data.label, "label", "FIELDNOTES");
          record.type = text(
            data.type,
            "type",
            record.example ? "示例" : "笔记",
          );
          record.dateLabel = text(data.dateLabel, "dateLabel", record.date);
          record.minutes = text(
            data.minutes,
            "minutes",
            `${Math.max(1, Math.ceil(plainText(content).length / 350))} 分钟`,
          );
          if (data.lesson !== undefined) {
            assert(
              (Number.isInteger(data.lesson) && data.lesson > 0) ||
                (typeof data.lesson === "string" &&
                  /^[0-9]+(?:-[a-z0-9-]+)?$/.test(data.lesson)),
              "lesson must be a course key",
            );
            record.lesson = data.lesson;
          }
        }
        records.push(record);
      }
    } catch (error) {
      throw Error(`${path.relative(root, file)}: ${error.message}`);
    }
  }
  assert(
    new Set(records.map((record) => record.slug)).size === records.length,
    `Duplicate slugs in ${kind}`,
  );
  return records.sort(
    (a, b) =>
      (b.date || "").localeCompare(a.date || "") ||
      a.order - b.order ||
      a.slug.localeCompare(b.slug),
  );
}
export async function compileContent(root) {
  const [posts, ideas, projects] = await Promise.all(
    ["posts", "ideas", "projects"].map((kind) => collection(root, kind)),
  );
  const lessons = posts
    .filter((post) => post.lesson !== undefined)
    .map((post) => String(post.lesson));
  assert(
    new Set(lessons).size === lessons.length,
    "Each lesson can link to only one post",
  );
  posts.push(...await documents(path.join(root, "files")));
  return { posts, ideas, projects };
}
