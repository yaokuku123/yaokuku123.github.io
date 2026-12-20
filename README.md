# Yorick Space · 内容上传 SOP（Agent 与人工通用）

正式站点 https://yaokuku123.github.io/ 。唯一日常维护源为 [站点仓库 main](https://github.com/yaokuku123/yaokuku123.github.io)。

## 1. 选择资产类型

| 类型 | 放置位置 | 展示 |
|---|---|---|
| 文章、研究、学习心得 | `content/posts/slug.md` | Writing 分类与文章详情 |
| 实验、Demo、个人作品 | `content/projects/slug.md` | Projects 列表与项目详情 |
| 短想法、观察 | `content/ideas/slug.md` | Ideas 时间线 |
| 图片 | `content/media/slug/` | 正文引用 `/media/slug/filename.png` |
| 公开附件 | `content/files/slug/` | Writing 资料分类及下载 |

每条内容是一份 UTF-8 Markdown，文件名使用英文小写、数字、连字符，既是永久地址也是唯一标识。三类都使用 YAML front matter + Markdown 正文。复制 `content/templates/` 下对应模板，去掉 `.example` 后缀，并填写真实信息。更新已有内容时保留文件名。

## 2. 内容契约

通用字段 `title`、`date`（YYYY-MM-DD）、`category`；正文直接从已有成果整理，保留作者原意、来源、图表与代码。文章可选 `description`（摘要）、`tags`、`lesson`（课程关联）；Ideas 适合简短记录。项目必须有标题、日期、摘要 `description` 和完整正文，可选 `link`（HTTPS 仓库或 Demo 地址）、`tags`、`status`。项目说明建议包含问题、设计、实现或展示、经验与后续方向。链接可以为空，尚无公开地址的实验也可记录。

所有内容支持 `draft: true` 隐藏页面，但公开仓库源文件仍可访问，私密草稿和未经授权的素材留在本地。文章摘要、阅读时间、目录与分类由构建自动生成。不要虚构项目贡献、指标或来源。项目只按 Markdown 主动收录，无自动 GitHub 仓库同步。

## 3. Agent 执行流程

用户明确要求上传或发布时，按以下步骤执行，无需修改网页模板。

```bash
git clone https://github.com/yaokuku123/yaokuku123.github.io.git yorick-site
cd yorick-site
```

进入克隆的目录（在当前项目临时目录中操作即可）；已有干净检出则 `git pull --ff-only origin main`。先阅读本 SOP 和模板，整理资料并写入对应资产目录；图片与附件放入相应子目录，检查相对正文引用。不要覆盖已有文件或从旧工作区导出覆盖远程。仅提交本次明确授权公开的内容。

```bash
npm ci
npm test
npm run build
git status --short
```

在 `dist/content/site.json` 检查目标 slug 出现、正文与链接正确。可用 `npm run dev` 本地预览，也可在 GitHub 编辑或上传文件。校验通过后精确 stage 此次新增或修改的文件，提交并推送到 main（若用户只要求草稿，留在本地）。

```bash
git add content/posts/your-slug.md
git commit -m "content: add your article"
git push origin main
gh run list --repo yaokuku123/yaokuku123.github.io --workflow pages.yml --limit 5
```

根据刚推送的 commit SHA 找到对应运行，使用 `gh run watch <run-id> --repo yaokuku123/yaokuku123.github.io --exit-status` 等待测试、构建和部署完成。失败则查日志、修复并重新提交。成功后访问 `https://yaokuku123.github.io/#/writing/slug` 或 `#/projects/slug`、`#/ideas`，检查实际线上内容（可读取 `https://yaokuku123.github.io/content/site.json` 验证）。向用户返回准确的网页链接、部署状态与提交 SHA。仅推送成功不代表网页已上线。

## 4. 维护与回滚

GitHub 网页直接上传同样会触发自动发布。PR 只做构建校验；合并到 main 后发布。需撤下内容时在用户授权范围内删除对应 Markdown，提交并部署；历史内容仍留在 Git 历史。失败构建不覆盖现有站点。回滚使用 revert，不强推。网站源文件公开，附件也公开可下载。
