import { escapeHtml as e, pageHead, missingPage } from "../lib/html.js";
export function projectsPage(projects) {
  const list = projects.length ? `<div class="repo-placeholders">${projects.map(project => `<article class="repo-placeholder repo-entry"><div><h2><a href="#/projects/${encodeURIComponent(project.slug)}">${e(project.title)}</a></h2><p>${e(project.desc)}</p><div class="repo-labels"><span>${e(project.date)}</span><span>${e(project.category)}</span>${project.tags.map(tag => `<span>${e(tag)}</span>`).join('')}</div></div><a class="repo-status" href="#/projects/${encodeURIComponent(project.slug)}">阅读 ↗</a></article>`).join('')}</div>` : '<p class="project-caption">这里会收录经过打磨的小实验、Demo 与个人项目。</p>';
  return `<section class="page open-source-page">${pageHead("> ls ./projects", "Projects", "从一个问题开始，做一点有意思的实践。")}<div class="project-toolbar"><span>${projects.length} 个项目</span></div>${list}</section>`;
}
export function projectDetailPage(projects, slug) {
  const project = projects.find(project => project.slug === slug);
  if (!project) return missingPage();
  return `<section class="page article"><a class="eyebrow text-link" href="#/projects">← BACK TO PROJECTS</a><h1>${e(project.title)}</h1><p class="article-deck">${e(project.desc)}</p><div class="article-meta"><span>${e(project.date)} · ${e(project.category)}</span><span>${e(project.status)}</span></div><div class="article-body">${project.html}</div>${project.link ? `<p><a class="gold-button" href="${e(project.link)}" target="_blank" rel="noreferrer">查看项目 ↗</a></p>` : ''}</section>`;
}
