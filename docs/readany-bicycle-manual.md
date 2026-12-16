# ReadAny 阅读器「自行车说明书」

> 按部件拆解 ReadAny 阅读器的功能、代码位置、完成度与质量问题、接口边界、单独优化/学习切入点，并附同类阅读器竞品对照。
>
> **代码快照**：`h1s97x/ReadAny` 默认分支 `main`（`1b690c9c`，tag v1.3.5，含 2026-08 纯阅读清理提交）+ 本地分支 `fix/pure-reading-cleanup`（`12dacade`，修复清理后移动端构建）。远端 `pure-reading` 分支（`e0421ee6`）比 `main` 落后 302 个提交，本文以当前 `main` 为准。
>
> **依据限制**：仅基于 GitHub 可见代码与公开网页信息；无法看到用户本地未推送改动。竞品信息标注了来源与可信度，未核实处明确标为推测。标注「未实测」的是仅通过读代码得出的结论，未在本机运行验证。

---

## 0. 怎么用这份说明书

把 ReadAny 想成一辆自行车：**车架**是 monorepo 与平台抽象，**车轮/传动**是阅读渲染引擎，**车把/坐垫**是阅读设置与交互，**刹车/灯**是标注、同步、TTS、统计等外设，**说明书附录**是 CLI、反馈、发布流水线。

每个部件按同一模板写：

1. **负责什么** — 一句职责 + 功能点
2. **现在代码在哪** — 目录、关键文件、入口
3. **完成度与质量问题** — 已可用 / 半成品 / TODO，附证据
4. **接口与边界** — 对外接口、依赖哪些部件、为什么能单独改
5. **单独优化 / 学习切入点** — 怎么改、值得学什么、推荐阅读代码/资料
6. **竞品对照** — 同类做到什么程度、可借鉴什么（带来源）

---

## 1. 全车部件地图

### 1.1 Monorepo 顶层（车架）

| 路径 | 角色 | 入口 / 说明 |
|---|---|---|
| `packages/core` | 平台无关核心库 `@readany/core` | 数据库查询、格式化、阅读逻辑、统计、同步、TTS、i18n |
| `packages/app` | 桌面端（Tauri 2 + Vite + React 19） | `src/App.tsx`、`src-tauri/` |
| `packages/app-expo` | 移动端（Expo / React Native） | `src/ReaderScreen.tsx`、`assets/reader/` |
| `packages/foliate-js` | 深度改装的 foliate-js 渲染引擎 | `src/`，含 `tts.js`、`quote-image.js`、fixed-layout 等定制 |
| `packages/cli` | `readany` 命令行工具 | `src/bin/readany.ts`，含 MCP/skill/EPUB 草稿 |
| `packages/feedback-worker` | Cloudflare Worker 反馈代理 | `wrangler.toml` |
| `website` | Astro + Starlight 文档站 | 通过 GitHub Pages workflow 发布 |
| 根目录 | pnpm workspace 脚本 | `dev`/`build`/`test`/`lint`/`version`/`tauri`/`expo`/`cli` |

### 1.2 编号部件清单

| # | 部件 | 一句话定位 | 主要代码 |
|---|---|---|---|
| A | 平台抽象与数据底座 | 所有文件/数据库/网络的统一接口与 SQLite 主库 | `core/src/services/platform.ts`、`core/src/db/` |
| B | 书库与导入 | 扫描/导入/去重/元数据/封面/缺书恢复 | `app/src/stores/library-store.ts`、`app-expo/src/stores/library-store.ts`、`core/src/import/` |
| C | 电子书解析与 EPUB 生产 | EPUB 解析/草稿/校验/导出，TXT/UMD 转 EPUB | `core/src/epub/`、`core/src/utils/txt-to-epub.ts`、`umd-to-epub.ts` |
| D | 阅读渲染引擎 | EPUB/PDF 排版渲染、翻页、目录、缩放 | `packages/foliate-js/`、`app/src/components/reader/`、`app-expo/assets/reader/` |
| E | 移动端 WebView 桥 | RN 与 reader.html 的消息协议 | `app-expo/src/hooks/use-reader-bridge.ts`、`scripts/build-reader.js` |
| F | 阅读排版与偏好设置 | 字体、行距、主题、边距、自定义字体、配置迁移 | `core/src/stores/settings-store.ts`、`font-store.ts`、`app-expo/src/stores/settings-store.ts` |
| G | 标注 / 笔记 / 书签 / 导出 | 5 色高亮、笔记编辑、书签、Markdown/JSON/Obsidian/Notion 导出 | `core/src/db/*-queries.ts`、`core/src/stores/annotation-store.ts`、`core/src/export/` |
| H | 搜索与知识检索 | 书内搜索、书库筛选、本地知识检索、CLI 查询 | `foliate-js` search、`app-expo/assets/reader/reader.template.html`、`core/src/knowledge/search.ts` |
| I | 阅读统计 / 目标 / 徽章 | 会话记录、日周月年报告、连续天数、目标、成就 | `core/src/stats/`、`app/src/components/stats/`、`app-expo/src/screens/stats/` |
| J | TTS 朗读 | 系统/Edge/DashScope/小米/OpenAI 兼容语音与播放队列 | `core/src/tts/`、`app/src/lib/tts/`、`app-expo/src/stores/tts-store.ts` |
| K | 同步与备份 | WebDAV/S3/LAN 增量同步、配置导入导出 | `core/src/sync/`、`app/src-tauri/src/sync/`、`app-expo/src/screens/SyncSettingsScreen.tsx` |
| L | 桌面外壳与 Rust 桥 | 窗口、SQL/FS 插件、内置 CLI 桥、更新器 | `packages/app/src-tauri/` |
| M | 移动端外壳 | 路由、原生模块、文件服务器、大文件元数据提取 | `app-expo/src/`、`app-expo/src/lib/` |
| N | CLI / MCP / 外部接口 | 终端操作书库与 EPUB 草稿、MCP 工具、skill | `packages/cli/src/` |
| O | 反馈 / 更新 / 文档站 / 工程流水线 | 崩溃反馈、GitHub Releases 检查、文档站、发布 CI | `core/src/feedback/`、`core/src/update/`、`website/`、`.github/workflows/` |

### 1.3 平台能力抽象（理解全车的关键）

`packages/core/src/services/platform.ts` 定义 `IPlatformService` / `IDatabase`，把文件读写、SQLite、HTTP/WebSocket、KV、剪贴板、分享/下载、局域网服务器、更新检查抽象成接口。桌面实现是 `app/src/lib/platform/tauri-platform-service.ts`（SQL 走 `tauri-plugin-sql`），移动实现是 `app-expo/src/lib/platform/expo-platform-service.ts`（`expo-sqlite` 等）。这是“同一套 core 同时跑桌面和手机”的车架。

---

## 2. 部件 A：平台抽象与数据底座

### 负责什么
- 统一文件系统、SQLite、网络、KV、剪贴板、分享、局域网服务、更新检查等平台能力。
- 管理主库 `readany.db` 的表结构与迁移（books / highlights / notes / bookmarks / book_groups / tags / book_tags / reading_sessions / sync_tombstones / sync_metadata / feedback）。

### 现在代码在哪
- 接口：`packages/core/src/services/platform.ts`（`IPlatformService`、`IDatabase`）。
- 主库建表与迁移：`packages/core/src/db/db-core.ts`（内联建表 + 迁移逻辑）、`packages/core/src/db/migrations.ts`（记录到 v1–v12）。
- 桌面平台实现：`packages/app/src/lib/platform/tauri-platform-service.ts`；移动端：`packages/app-expo/src/lib/platform/expo-platform-service.ts`。
- 桌面存储根目录：`packages/app/src/lib/desktop-library-root.ts`（`DATA_DB_FILES` 仍含 `vectors.db`）。
- 旧/重复 schema 副本：`packages/app/src/lib/db/{database.ts,migrations.ts,schema.sql}`；Rust 初始化：`packages/app/src-tauri/src/db/schema.rs`。

### 完成度与质量问题
- **已可用**：主库建表、查询、迁移在 core 单测中覆盖（core 54 个测试文件 / 376 个测试通过）。
- **半成品/残留**：
  - `readany_local.db` / `initLocalDatabase` 基本是空壳，是原向量库（`chunks` 表）清理后的残留（读代码可见；`desktop-library-root.ts` 仍列 `vectors.db`）。
  - **三处 schema 漂移**：`core/db/db-core.ts`、`app/src/lib/db/migrations.ts`（仅到 v1–v4，`schema.sql` 仍含 `chunks`）、`app/src-tauri/src/db/schema.rs`（建表仍含 `chunks` 和旧字段）。这是后续最容易踩坑的质量点。
- **建议优先清理**：统一 schema 单一来源，删除死表和重复迁移文件。

### 接口与边界
- 边界就是 `IPlatformService` / `IDatabase` 两个接口；所有业务模块只依赖接口，不直接碰平台 API。
- 依赖它的部件：B/F/G/I/J/K/L/M/N 全部。反过来它不依赖任何业务部件，因此可以**独立重构**（例如统一迁移、替换数据库层）而较少影响业务。
- 改接口签名会影响两端平台实现，需要同步改 `tauri-platform-service.ts` 与 `expo-platform-service.ts`。

### 单独优化 / 学习切入点
- 切入点 1：把三处 schema 合并为 `core` 单一生成源，桌面 Rust 初始化改为调用 core 或读取同一迁移清单。
- 切入点 2：给 `IDatabase` 增加类型化 repository 或批量事务测试，重点看 `db-core.ts` 如何兼容旧版本升级。
- 可学：SQLite 迁移幂等设计、跨平台存储抽象（Tauri SQL / expo-sqlite 差异）。

### 竞品对照
- **Calibre** 以本地 SQLite 书库为核心，元数据/格式/封面统一管理，是“本地库 + 工具链”的典范（来源：calibre 官网/广泛公开资料，可信度中高）。ReadAny 的主库思路接近，但缺 Calibre 那种成熟的书库后端与格式转换 CLI（见部件 C）。
- **Readium** 不直接管理本地库，而是提供阅读器工具包与 Web Publication Manifest 抽象（来源：readium.org、github.com/readium，可信度高，官方文档）。可借鉴其“清单/资源模型与平台解耦”的分层。

---

## 3. 部件 B：书库与导入

### 负责什么
- 管理书库列表、导入本地书、解析元数据与封面、去重、WebDAV 远端选书导入、软删除与缺书恢复。

### 现在代码在哪
- 桌面 `packages/app/src/stores/library-store.ts`（约 1328 行）：导入、格式转换、元数据/封面、缺书重导。
- 移动 `packages/app-expo/src/stores/library-store.ts`（约 1381 行）：与桌面重复实现，刚移除自动向量化队列/`isVectorized`/`vectorizeProgress`。
- 类型与格式：支持 EPUB / PDF / MOBI / AZW / AZW3 / CBZ / FB2 / FBZ / TXT / UMD。
- 解析：`core/src/epub/` 元数据/封面解析、`core/utils/txt-to-epub.ts`、`umd-to-epub.ts`、`umd-parser.ts`；桌面用 `pdfjs-dist` 生成 PDF 封面；移动 `app-expo/src/lib/metadata-extractor.ts`（支持 range 读取超大 EPUB）。
- 去重：`core/src/import/import-dedupe.ts`。
- WebDAV 导入：`core/src/import/webdav-import-service.ts`；桌面 `DesktopImportActions.tsx`，移动 `LibraryScreen` + `WebDavImportBrowserScreen`。
- 缺书恢复：`MissingBookPrompt` / `missing-book-prompt-store`、`inspectDeletedBookCandidate` / `reimportDeletedBook`、软删除 `deletedAt`。

### 完成度与质量问题
- **已可用**：主流程导入、解析、封面、去重、软删除恢复都有实现。
- **质量问题**：
  - 桌面与移动 `library-store` 各自 1300+ 行，逻辑重复、行为可能漂移。
  - 格式“支持列表”与实际转换能力不匹配：MOBI/AZW3/FB2/CBZ/UMD 等主要靠“转成 EPUB 或借用渲染”的零散路径，`EPUB_CONVERSION_PLAN.md` 的 Phase 1–6（DOCX/Markdown/HTML/PDF/MOBI/FB2/CBZ 转换器、批量）尚未实现，仓库没有 `core/src/convert` 目录。
  - PDF 封面依赖桌面 `pdfjs-dist`，移动侧覆盖较弱。
- **证据**：`EPUB_CONVERSION_PLAN.md` 存在但无对应源码目录；两端 `library-store.ts` 文件规模。

### 接口与边界
- 对外是书库 store 的 action（导入/删除/更新元数据/查询），底层通过 `IPlatformService` 读写文件、通过 core db 写 `books` 表。
- 依赖 A（平台/DB）、C（解析/EPUB 生产）。
- 被 D（打开书）、I（统计引用书目）、K（同步文件/封面）、N（CLI books）依赖。
- 可独立优化的点：把两端共用逻辑下沉到 `core/src/library/`，两端只保留平台特化（文件选择、权限）。

### 单独优化 / 学习切入点
- 先做“导入管线”抽象：Detect format → Extract metadata/cover → Optional convert → Save blob + DB row，用接口串起来，桌面/移动各自注入实现。
- 补全小格式转换先做 TXT/HTML → EPUB，验证 `epub/validate` 与 `epub/inspect` 闭环。
- 可学：`app-expo/src/lib/metadata-extractor.ts` 的 range 读取超大文件策略；`import-dedupe.ts` 的去重键设计。

### 竞品对照
- **Koodo Reader**：支持 EPUB/PDF/MOBI/AZW3/FB2/CBZ/CBT 等多种格式，内置书库管理、标签/书架、备份同步，并有格式扩展 Roadmap（来源：github.com/koodo-reader/koodo-reader、koodoreader.com/en/document/roadmap，官方，可信度高）。可借鉴其“导入即入库 + 统一元数据面板 + 多端同构书库”的完成度。
- **Calibre**：格式转换（`ebook-convert`）和元数据打磨是行业标杆（来源：calibre 官网及公开资料，可信度中高）。ReadAny 的 `EPUB_CONVERSION_PLAN.md` 基本是在对齐这个方向，但还没落地。
- **Thorium Reader**：面向 EPUB/PDF/Audiobook/Divina，导入侧更依赖 readium 解析器，不强调格式转换（来源：edrlab/thorium-reader、daisy.org 指南，可信度高）。

---

## 4. 部件 C：电子书解析与 EPUB 生产

### 负责什么
- 纯 TS 的 EPUB 结构操作：检查、读章节、元数据/TOC 编辑、校验、导出、草稿与 diff/undo；TXT/UMD 转 EPUB。

### 现在代码在哪
- `packages/core/src/epub/{inspect,draft,chapter,diff,validate,export,toc,metadata,zip}.ts`。
- `packages/core/src/utils/{txt-to-epub.ts,umd-to-epub.ts,umd-parser.ts}`。
- 设计计划：根目录 `EPUB_CONVERSION_PLAN.md`（Phase 1–6，未实现完整）。
- CLI 暴露：`packages/cli/src/epub*` 相关命令（inspect/draft create/chapter read patch/chapters patch/metadata patch/toc rebuild/history/diff/undo/validate/export/discard）。

### 完成度与质量问题
- **已可用**：EPUB inspect/validate/章节读取/元数据与目录改写/zip 导出/diff 与历史/草稿在 core 与 CLI 侧有实现，并有对应单测的一部分。
- **未完成**：`EPUB_CONVERSION_PLAN.md` 规划的通用转换器（DOCX/Markdown/HTML/PDF/MOBI/FB2/CBZ）没有源码；仓库无 `core/src/convert`。
- **质量问题**：EPUB 草稿功能目前主要服务 CLI/外部 agent，桌面/移动 UI 基本没有入口（读代码未见 UI 调用）；功能定位需产品决定。

### 接口与边界
- 纯函数/纯库，输入 zip 字节或文件，输出新 zip/结构化结果，不依赖平台与 UI。依赖仅 `zip` 工具与 XML/HTML 解析。
- 被 B（格式转换）、N（CLI EPUB 命令）使用。
- **最容易单独开发和学习**：纯数据变换，改动不会影响阅读器 UI/渲染。

### 单独优化 / 学习切入点
- 先实现 `convert/` 的 TXT/HTML/Markdown → EPUB，复用 `epub/validate`、`epub/inspect` 做验收。
- 读 `core/src/epub/zip.ts`、`validate.ts` 学习 EPUBCheck 常见错误的最小校验集；读 `diff.ts` 学习 zip 内条目级 diff。
- 推荐资料：W3C EPUB 3 规范、EPUBCheck、Calibre `ebook-convert` 文档。

### 竞品对照
- **Calibre**：格式转换 + 元数据写入 + 编辑书籍是核心能力，支持极多输入输出格式（来源：calibre 官网，可信度中高）。
- **Koodo/Thorium/Readest**：基本不做“写回 EPUB”，主要是读取与注释；Readest 支持 EPUB/PDF 阅读与部分工具（来源：官方仓库/文档，可信度中高）。ReadAny 的“可写回 EPUB + diff/undo”在开源阅读器里是差异化亮点，值得保留并做成桌面/移动可用的能力。

---

## 5. 部件 D：阅读渲染引擎

### 负责什么
- 把 EPUB（reflow / fixed layout）和 PDF 渲染成可翻页、可选择、可搜索、可加标注的阅读视图，处理目录、进度、字体、分页、图片引用等。

### 现在代码在哪
- 引擎：`packages/foliate-js/`（内置 fork，含 `tts.js`、`quote-image.js`、fixed-layout 定制和大量本地提交）。
- 桌面端：
  - 入口 `packages/app/src/components/reader/ReaderView.tsx`（架构注释：File → DocumentLoader → BookDoc → FoliateViewer → `<foliate-view>`）。
  - 辅助 `DocumentLoader`、`book-cache`、`useFoliateView`、`useFoliateEvents`、分页/进度逻辑。
  - UI 部件：`FoliateViewer`、`ReaderToolbar`、`FooterBar`、`TOCPanel`、`SearchBar`、`SelectionPopover`、`HighlightPanel`、`NotebookPanel`、`TTSControls`、`TTSPage`、`BookmarkRibbon`、`ResizeHandle`。
  - 固定布局 PDF 缩放范围 0.5–3.0。
  - 中文注音：`packages/app/src/lib/ruby/{pinyin-processor,dict-service,ruby-injector}`（日文/注音 TODO）。
- 移动端：
  - `packages/app-expo/src/ReaderScreen.tsx`（约 2005 行，WebView 宿主）。
  - `packages/app-expo/assets/reader/reader.template.html` 由 `scripts/build-reader.js`（esbuild 打包 foliate）生成 `reader.html`。
  - 面板：`ReaderSettingsPanel`、`ReaderTOCPanel`、`ReaderNoteViewModal`、`SelectionPopover` 等。
- 核心阅读逻辑（平台无关）：`packages/core/src/reader/{annotation-order,font-themes,keyboard,pagination,progress,selection-note,session-detector,toc}.ts`。

### 完成度与质量问题
- **已可用**：EPUB 阅读、目录、搜索、高亮、进度、PDF 基本阅读、TTS 集成、移动端 WebView 阅读均可用；移动端刚修复清理后语法/类型错误并通过 `tsc --noEmit`。
- **质量问题与 TODO**：
  - 渲染层在桌面和移动各写一套宿主适配（`FoliateViewer.tsx` vs `reader.template.html`），行为容易漂移；移动端 HTML 是构建产物，改模板后需重新 build（`pnpm --filter @readany/app-expo build:reader`）。
  - 拼音注音仅支持部分模式，日文/注音 TODO（`lib/ruby` 注释可见）。
  - 存在死代码/残留：`ReaderScreen` 中 `goBackToPreviousLocation`/`canGoBack`、未使用的 `i18n`；移动端刚移除了章节翻译相关桥接与模板逻辑，仍需清理两端 AI/翻译残留（如桌面 `AskAIDialog.tsx`、`reader.askAI` key）。
  - `foliate-js` 为内置 fork，上游升级合并成本高；引擎与业务耦合点在 `reader.template.html`（单文件 2000KB 左右，逻辑较多）。
  - 固定布局与 PDF 的高级交互（缩放记忆、双击缩放等）能力有限（读代码未见完整实现）。

### 接口与边界
- 核心边界是 `foliate-view` DOM 元素及其事件（relocate、load、selection 等）与命令（next/prev、goTo、search、addAnnotation 等）；业务通过 `<foliate-view>` 事件协议与书库/标注/设置/进度交互。
- 依赖 A（文件读取）、C（EPUB 解析辅助）、F（字体/排版）、G（标注渲染）、J（TTS 高亮）。
- 可单独优化的点：只改 `foliate-js` 或宿主适配中的一层，通过事件契约回归；适合做引擎升级、分页算法、注音等独立实验。

### 单独优化 / 学习切入点
- 读 `foliate-js` 的 `view.js` 分页算法、`epub.js` 加载、`tts.js` 语音标注与 `quote-image.js`；再读 `ReaderView.tsx` 的组件层次。
- 建议实践：把“进度/目录/搜索/选区”四类桥接协议文档化并加最小契约测试；移动端把 `reader.template.html` 中的大段业务拆成模块（esbuild 已具备 bundling 能力）。
- 推荐资料：foliate-js 仓库 README 与源码（https://github.com/johnfactotum/foliate-js）；W3C CSS Multi-column Layout（分页基础）。

### 竞品对照
- **Foliate / foliate-js**：ReadAny 的引擎直接来源于此；上游强调 GTK 桌面阅读、弹出脚注、媒体覆盖、RTL/竖排、自动断词、词典插件，TTS 走 speech-dispatcher（来源：https://github.com/johnfactotum/foliate、https://johnfactotum.github.io/foliate/、foliate-js README，官方，可信度高）。可借鉴其清晰的引擎/应用分层与插件式词典。
- **Thorium Reader**：基于 Readium Desktop，支持 EPUB 3 reflow/fixed、DAISY、PDF，强在可访问性、朗读与导航（来源：edrlab/thorium-reader、Microsoft Store 页面、daisy.org 指南，可信度高）。可借鉴其对无障碍/键盘导航的投入。
- **Readium**：提供 Decoration API、搜索、TTS、Media Overlays 等工具包能力，面向多平台 app（来源：readium.org/kotlin-toolkit、github.com/readium，官方，可信度高）。可借鉴其“渲染层通过标准接口暴露标注/装饰/朗读”的设计。
- **Readest**：Tauri 跨平台，EPUB/PDF，带注释、TTS、翻译、AI 摘要（来源：github.com/readest/readest、readest.com/docs，官方，可信度中高）。与 ReadAny 形态最接近，值得重点对标其跨端一致性与阅读体验细节。

---

## 6. 部件 E：移动端 WebView 桥

### 负责什么
- 在 React Native 与 WebView 内的 `reader.html` 之间传递命令与事件：加载书、翻页、目录、搜索、高亮、设置、TTS 高亮、书签等。

### 现在代码在哪
- `packages/app-expo/src/hooks/use-reader-bridge.ts`：RN 侧消息处理与命令封装。
- `packages/app-expo/assets/reader/reader.template.html`：WebView 侧消息处理（`doGetChapterParagraphs`、Chapter Translation handlers 等刚被移除）。
- `packages/app-expo/scripts/build-reader.js`：用 esbuild 打包 foliate 生成 `assets/reader/reader.html`。

### 完成度与质量问题
- **已可用**：核心阅读桥接可用，`tsc --noEmit` 通过。
- **刚清理**：章节翻译相关 ref/消息/模板 handler 与 `.readany-translation` CSS 已移除，模板重新生成（grep `ChapterTranslation`/`readany-translation` 为 0）。
- **质量点**：桥接协议靠字符串消息，缺少类型化 schema 与契约测试；`reader.template.html` 与 `use-reader-bridge.ts` 需人工保持一致，是回归高发区。

### 接口与边界
- 对外只暴露 hook 的命令与回调给 `ReaderScreen`；对 WebView 是 `postMessage` 协议。
- 依赖 D（渲染引擎模板）、F（设置）、G（标注）、J（TTS 高亮）。
- 可单独优化：协议类型化（共享 TS 类型生成消息常量）、拆分模板内逻辑。

### 单独优化 / 学习切入点
- 把消息名与 payload 抽到共享 `bridge-protocol.ts`，两端引用；给 reader template 增加少量单元测试（jsdom/纯函数抽取）。
- 可学：WebView 通信的节流/批处理、RN 与网页事件模型差异处理。

### 竞品对照
- **Readest** 同为跨平台（含移动端）阅读器，采用 WebView/Web 技术渲染与原生壳桥接（来源：github.com/readest/readest，可信度中）。可借鉴其跨端一致性与原生能力封装。
- **Koodo Reader** 移动端为 React Native/WebView 路线（来源：koodo-reader 仓库与官网，可信度中高）。可借鉴其移动端手势与设置同步体验。

---

## 7. 部件 F：阅读排版与偏好设置

### 负责什么
- 阅读外观与交互设置：字号、行高、字体主题、阅读视图模式、分页布局、PDF 缩放、页边距、段间距、顶部标题/进度、底部时间电量、音量键翻页、默认高亮色、跟随系统字号；自定义字体导入与 `@font-face` 生成；配置导入导出。

### 现在代码在哪
- core：`packages/core/src/stores/settings-store.ts`（`ReadSettings`、`resetToDefaults`）、`packages/core/src/stores/font-store.ts`（约 329 行，自定义字体、`buildCustomFontFaceCSS`）。
- core 阅读常量：`core/src/reader/font-themes.ts`（`FONT_THEMES` 仅 `system`/`Literata`）、`keyboard.ts`、`pagination.ts`。
- 桌面：多数 `packages/app/src/stores/*` 只是 re-export core（5–11 行）；`app/src/pages/Settings` 等。
- 移动：`packages/app-expo/src/stores/settings-store.ts` 是**独立副本**；`AppearancePage.tsx`（刚把 handleNext 从 `AI` 改为 `Sync`）、`FontSettings`。
- 配置迁移：`core/src/utils/config-transfer.ts`（base64 token 编解码），桌面/移动 `ConfigTransfer`。
- 桌面存储位置迁移：`desktop-library-root.ts` + GeneralSettings。
- i18n：`core/src/i18n/` 7 语言（en/zh/zh-TW/ja/ko/fr/es）各 10 模块共 70 个 JSON。

### 完成度与质量问题
- **已可用**：桌面设置丰富，字体/排版即时生效；移动端设置面板可用。
- **质量问题**：
  - 桌面用 core `settings-store`、移动用本地副本，默认值已漂移：移动默认 `fontTheme: classic`、`double` 翻页，且缺 `fixedLayoutZoom`/`followSystemFontScale`/`resetToDefaults`（读两端代码对比）。同一用户跨端体验会不一致。
  - i18n 残留大量 `ai_*`/`translation_*`/`skills_*`/`vm_*`/`vectorize` key；两套设置文案键可能不同步。
  - 移动端 `withPersist("settings", (set)=>{...}, undefined, migrateSettingsState)` 刚修复过类型。
  - 桌面旧 page 文件与组件并存，存在样式/CSS 残留（如 `.chat-markdown`）。

### 接口与边界
- core settings store 是单一状态源（桌面）；移动副本需对齐。字体 CSS 生成是纯函数，被渲染层消费。
- 依赖 A（KV 持久化）、D（应用样式）。
- 可单独优化：合并移动端到 core store（只需处理移动专有项或 platform guard）。

### 单独优化 / 学习切入点
- 统一 `ReadSettings` 默认值与迁移；写一个两端共用的设置 schema/版本迁移测试。
- 清理 i18n 未用 key（先做引用统计再删），建立 key lint。
- 可学：Zustand persist + 版本迁移写法；`buildCustomFontFaceCSS` 如何在 WebView/浏览器中注入自定义字体。

### 竞品对照
- **Koodo Reader**：主题/排版/布局设置丰富，多端设置可备份同步（来源：koodo-reader 官网与仓库，可信度高）。
- **Readest**：主打现代排版、主题与多端一致设置（来源：readest.com/docs、github.com/readest/readest，可信度中高）。
- **微信读书**：排版/字体/背景高度打磨，且云端同步偏好（来源：weread.qq.com 及公开使用说明，官方页面可信度中高、细节为常识推断）。可借鉴其“少即是多”的默认排版策略。
- **Kindle/Apple Books**：系统级排版与字体管理成熟（通用公开知识，未在本次核实官方源码/文档，可信度中，属常识性描述）。

---

## 8. 部件 G：标注 / 笔记 / 书签 / 导出

### 负责什么
- 高亮（5 色）、笔记编辑与富文本、书签、书内目录/笔记面板、标注排序与定位恢复；导出为 Markdown / JSON / Obsidian / Notion 等。

### 现在代码在哪
- 查询：`core/src/db/{highlight-queries,note-queries,bookmark-queries,session-queries}.ts`。
- store：`core/src/stores/annotation-store.ts`、`notebook-store.ts`；`core/src/reader/{annotation-order,selection-note}.ts`。
- 导出：`core/src/export/{annotation-exporter,notes-export,knowledge-export}.ts`（kind: markdown/json/obsidian/notion）。
- 桌面 UI：`SelectionPopover.tsx`、`HighlightPanel.tsx`、`NotebookPanel.tsx`、`NoteEditor`、`RichTextEditor`、`BookmarkRibbon`；`AskAIDialog.tsx` 为死文件（建议删除）。
- 移动 UI：`ReaderNoteViewModal`、`SelectionPopover`、书签下拉等（模板内）。
- 笔记富文本残留：`.chat-markdown` CSS、`tts/text-utils` 与 `ruby-injector` 中 `.readany-translation` selector 等待清理（部分已清理）。

### 完成度与质量问题
- **已可用**：高亮/笔记/书签/导出链路完整，数据库与排序逻辑有 core 单测覆盖一部分。
- **质量问题**：
  - 导出目标（Notion/Obsidian）如果只是格式转换而非真正 API 集成，需要确认 UI 说明与实际一致（读代码为文本格式导出）。
  - 死代码/残留：`AskAIDialog.tsx`、`reader.askAI` i18n key、`.chat-markdown`、部分翻译相关 CSS/selector。
  - 标注在 PDF/fixed layout 上的支持程度弱于 reflow EPUB（需要验证；推断）。

### 接口与边界
- `annotation-store` 通过 core db queries 持久化；渲染层通过 foliate annotation API 渲染/定位；导出器读取 store 数据输出文本。
- 依赖 A（DB）、D（定位/渲染）、F（默认高亮色）。
- 可单独优化：导出器是纯逻辑，易扩展新格式与测试；UI 面板可独立改版。

### 单独优化 / 学习切入点
- 增加导出模板与单测（Obsidian frontmatter / 双链、Markdown 引用定位）；清理死文件与残留 key。
- 读 `annotation-order.ts` 与 `selection-note.ts` 学习跨章节标注排序与选区归一化。
- 可学：foliate annotation 的数据结构、Markdown 导出转义、富文本与纯文本双存储。

### 竞品对照
- **Koodo Reader**：笔记/高亮/书签与导出同步到 Readwise、Notion、Obsidian、Joplin 等（来源：github.com/koodo-reader/koodo-reader，官方，可信度高）。ReadAny 的导出能力可向“直接集成/更完整模板”学习。
- **Thorium Reader**：EPUB 及（v3.5 起）PDF 的注释/高亮/书签，遵循 EPUB Annotation 模型，强调互操作（来源：Thorium release notes 3.5、edrlab discussion #3893，官方，可信度中高）。
- **Readium**：Decoration API 统一高亮/装饰呈现（来源：readium.org/kotlin-toolkit，可信度高）。
- **微信读书**：划线、想法、笔记导出、社交化阅读（来源：weread.qq.com、weread-skills 页面，官方，可信度中高）。
- **Readest**：注释、摘录与跨端同步（来源：github.com/readest/readest，可信度中高）。

---

## 9. 部件 H：搜索与知识检索

### 负责什么
- 书内全文搜索与跳转；书库按标题/作者/标签前端筛选；`core/knowledge/search.ts` 本地关键词/模糊扫描 books + notes + highlights；CLI 的 knowledge/context 查询。

### 现在代码在哪
- 书内搜索：foliate `view.search` + 桌面 `SearchBar.tsx` + 移动 `reader.template.html` 搜索逻辑。
- 书库搜索：桌面/移动 `LibraryScreen` 前端 filter。
- 本地知识检索：`packages/core/src/knowledge/search.ts`（纯本地关键词/模糊扫描，CLI 使用，未见桌面/移动 UI 入口）。
- AI 清理后已无全文索引/向量检索；`chunks` 表为历史残留。

### 完成度与质量问题
- **已可用**：书内搜索、书库筛选。
- **半成品**：`knowledge/search.ts` 仅 CLI 用，缺少 UI；无跨书全文索引；向量搜索被移除后留下 `chunks` schema/旧代码引用（含 CLI 的 `rag.search` 权限残留导致 check 失败、测试报 `no such table: chunks`）。
- **质量问题**：搜索逻辑分散在三处（foliate、前端 filter、core knowledge），能力边界没有统一。

### 接口与边界
- 书内搜索依赖 D 的引擎接口；书库筛选依赖 B 的 store；knowledge search 依赖 A 的 DB 只读查询。
- 可单独优化：knowledge search 可独立做成“本地索引服务”，不依赖 UI 与渲染层；书内搜索交回引擎即可。

### 单独优化 / 学习切入点
- 明确产品定位：纯阅读版是否需要跨书全文搜索？若需要，可在 core 建可选 FTS（SQLite FTS5）索引，写索引器与查询测试，保持与渲染层解耦。
- 先清理 CLI 的 `rag.search`/`chunks` 残留，使 CLI check/test 恢复。
- 可学：SQLite FTS5、模糊匹配算法、搜索高亮选区映射。

### 竞品对照
- **Koodo Reader**：书内搜索、书库搜索/筛选，支持词典查询（本地 MDX 词典）（来源：koodo-reader 仓库/站点，可信度高）。
- **Foliate**：引擎内置搜索模块，可独立使用（来源：foliate-js README，官方，可信度高）。
- **Thorium**：EPUB/PDF 搜索与注释（来源：edrlab 文档，可信度中高）。
- **Calibre**：书库元数据搜索/高级查询成熟（来源：calibre 官网，可信度中高）；全文索引更多由第三方插件/Calibre 内容服务器提供（细节为公开资料，可信度中）。
- **微信读书**：全书搜索、AI 问书（联网）能力（来源：weread.qq.com，官方，可信度中高；AI 部分与纯阅读定位相悖）。

---

## 10. 部件 I：阅读统计 / 目标 / 徽章

### 负责什么
- 记录阅读会话，生成日/周/月/年/终身统计、对比、洞察与分享卡片模型；阅读目标、连续天数（streak）、成就徽章、预计完成时间（ETA）。

### 现在代码在哪
- `packages/core/src/stats/`：
  - `reading-stats.ts`（`ReadingStatsService`）、`fact-builder`/`live-facts`/`live-reading-stats`。
  - `report-builder`（day/week/month/year/lifetime + comparison + insights + share card model）、`reports-service`、`view-model-builder`。
  - `goals-service`/`goals-store`、`streak-service`、`badges.ts`、`eta-service`、`period-utils`/`refresh-policy`/`schema`。
- 桌面 UI：`packages/app/src/components/stats/*`。
- 移动 UI：`packages/app-expo/src/screens/stats/*`、`StatsScreen`、`BadgesScreen`、ProfileScreen 统计卡片/热力图。
- 设计文档：`docs/stats-design/*`。
- 测试：badges、fact-builder、goals、live-facts、report-builder、reports-service、view-model-builder 等单测。

### 完成度与质量问题
- **完成度高、质量较好**：模块化分层清晰（facts → report → view-model），核心层单测充分，是仓库里最成熟的子系统之一。
- **质量点**：桌面/移动分别实现 view-model 呈现，存在重复；统计与同步（K）的边界需要确认是否只同步 session 原始数据（读代码看 `reading_sessions` 属主库同步表之一）。

### 接口与边界
- 输入来自 A 的 `reading_sessions`/books 数据与 `session-detector`；输出为 view-model 给 UI。
- 依赖 A（DB）、B（书目）。
- 纯计算层在 core，**非常适合单独开发**（新增指标、测试、导出报告）。

### 单独优化 / 学习切入点
- 读 `docs/stats-design/` 然后按 `fact-builder → report-builder → view-model-builder` 走数据流。
- 可做：新增分享卡导出图、年度报告导出、目标趋势预测；为新增指标补单测。
- 可学：事实与视图分离（CQRS 思路）、时间分区统计、时区/跨天边界处理（`period-utils`）。

### 竞品对照
- **微信读书**：阅读时长、天数、偏好深度分析、笔记统计，社交化周报（来源：weread.qq.com、weread-skills 页面，官方，可信度中高）。可借鉴其轻量可炫耀的分享卡与周/年报告呈现。
- **Readest**：Advanced Reading Stats，追踪时长、页数等（来源：github.com/readest/readest，官方 README，可信度中高）。
- **Koodo Reader**：统计相对基础（来源：koodo-reader 仓库/站点，可信度中高；具体统计项为概况）。
- **Apple Books/Kindle**：年阅读目标、连续阅读、成就（通用公开知识，本次未核实官方文档，可信度中）。

---

## 11. 部件 J：TTS 朗读

### 负责什么
- 把当前页/章节文本转语音播放，支持系统语音与多种云/本地引擎、语音配置 profile、分块、脚注清洗、播放游标与重读、转写高亮、移动端后台播放与定时关闭。

### 现在代码在哪
- core：`packages/core/src/tts/`：
  - `types.ts`：引擎 `system | edge | dashscope | xiaomi | openai-compatible`（旧 `browser` 归一为 `system`）、多 profile、`TTS_PROVIDER_DEFINITIONS` 及各引擎语音列表。
  - `tts-players.ts`：BrowserTTSPlayer / DashScopeTTSPlayer / XiaomiTTSPlayer / OpenAICompatibleTTSPlayer / EdgeTTSPlayer。
  - `cloud-tts.ts`（Xiaomi / OpenAI chat audio）、`edge-tts.ts`（SSML/bookmark）、`text-utils.ts`（分块/脚注/清洗）、`playback-cursor.ts`、`respeak.ts`、`display.ts`、`voice-groups.ts`。
- 桌面：`packages/app/src/lib/tts/tts-service.ts`（单例适配）、`system-voices.ts`；UI `TTSControls/TTSPage`。
- 移动：`packages/app-expo/src/stores/tts-store.ts`（约 678 行，react-native-track-player 后台播放）、TrackPlayer 系列播放器、expo-speech 系统语音；UI `TTSMiniPlayer`/`FloatingTTSBubble`/`TTSSleepTimerSheet`/`VoicePickerModal`/`TTSPage`。
- foliate 集成：`packages/foliate-js/src/tts.js`（朗读高亮/SSML）。
- 设计文档：`docs/system-voice-design.md`、`docs/TTS_FOLIATE_NATIVE_MIGRATION.md`。
- 测试：cloud-tts、playback-cursor、respeak、text-utils、tts-players、types、tts-store 等单测。

### 完成度与质量问题
- **完成度高**：多引擎、多端播放、后台播放、断点游标、移动播放器 UI 都有，单测覆盖广。
- **注意**：OpenAI-compatible 的 `chat/completions` 音频回传属于 TTS 能力，**不是 AI 对话**，纯阅读版应保留。
- **质量问题**：桌面与移动播放器实现分叉（桌面单例 + core players，移动 TrackPlayer 包装）；`docs/TTS_FOLIATE_NATIVE_MIGRATION.md` 表明 foliate 原生 TTS 迁移部分完成（需核实剩余项）；云 TTS 需要用户配置 key，属于可选外部依赖；部分注释/文本工具残留翻译相关 selector 待清理。

### 接口与边界
- core 定义 `TTSPlayer` 接口与引擎配置；桌面/移动各自提供播放宿主（WebAudio / expo-speech / TrackPlayer）；渲染层接收高亮位置。
- 依赖 D（文本与高亮）、F（设置）。
- 可单独优化：文本分块与游标逻辑在 core，纯逻辑易测；新引擎只需实现 `TTSPlayer`。

### 单独优化 / 学习切入点
- 读 `text-utils.ts` 的分块/脚注处理与 `playback-cursor.ts` 的续播恢复；对照 `cloud-tts.ts` 与 `edge-tts.ts` 的协议实现。
- 可做：统一桌面/移动的播放队列协议、完善朗读高亮与跨页续播、离线语音缓存。
- 可学：Web Speech API、SSML、Edge TTS 协议、react-native-track-player 后台播放生命周期。

### 竞品对照
- **Koodo Reader**：支持多种 TTS 与翻译 provider（Roadmap 亦提及扩展 TTS provider）（来源：koodoreader.com roadmap、github.com/koodo-reader/koodo-reader，可信度高）。可借鉴其 provider 配置化思路，ReadAny 已较接近。
- **Readest**：支持设备端/浏览器/云端 TTS，Edge 语音、自接 OpenAI 兼容语音（来源：github.com/readest/readest releases、readest.com/docs，可信度中高）。与 ReadAny 引擎选择高度重叠，可对标其移动端后台播放与语音切换体验。
- **Foliate**：TTS 通过 speech-dispatcher（Linux 桌面）（来源：foliate FAQ，官方，可信度高）。
- **Thorium**：EPUB/PDF 的 TTS 朗读与导航（来源：Microsoft Store/官方说明，可信度中高）。
- **微信读书**：AI 朗读与真人讲书（来源：weread.qq.com、应用宝文章，可信度中）。纯阅读版不追真人讲书，但可学其听书界面与进度联动。

---

## 12. 部件 K：同步与备份

### 负责什么
- 跨设备同步书库元数据、阅读进度、标注/笔记/书签、阅读会话与文件/封面；支持 WebDAV、S3（R2/OSS/COS/MinIO 路径样式）、局域网直连；配置导入导出（base64 token）。

### 现在代码在哪
- core：`packages/core/src/sync/`：
  - `sync-store.ts`（约 960 行）、`sync-types.ts`、`sync-adapter.ts`、`sync-backend-factory.ts`。
  - `simple-sync.ts`：每设备增量 JSON `device-{id}.json` + `sync_tombstones` LWW + 文件/封面同步。
  - 后端：`webdav-backend.ts`/`webdav-client.ts`、`s3-backend.ts`/`s3-paths.ts`、`lan-backend.ts`/`lan-server.ts`、`sync-files.ts`、`sync-naming.ts`、`sync-transfer.ts`。
- 桌面 Rust：`packages/app/src-tauri/src/sync/{commands.rs,lan_server.rs}`（axum 服务器、`sync_vacuum_into`/`integrity_check`/`hash_file`/`get_local_ip`）。
- 桌面前端：`packages/app/src/lib/sync/sync-adapter-desktop.ts`、`use-sync.ts`、`use-auto-sync.ts`。
- 移动：`SyncSettingsScreen.tsx`、`SyncSettings`、`ConfigTransfer`（移动端 LAN server 有 Expo Go 不支持提示，依赖原生能力）。
- 设计文档：`docs/sync-design.md`。
- 测试：`webdav-client`、`sync-store` 等 core 测试。

### 完成度与质量问题
- **已可用**：WebDAV/S3/LAN 三种后端、增量文件、tombstone LWW、桌面直启 LAN 服务器、手动/自动同步 UI。
- **半成品/需核实**：`docs/sync-design.md` 中的部分设计（如 TLS、mDNS）可能未全部实现（未逐项核实，需对照代码）；桌面与移动 LAN 能力不一致（移动依赖原生模块/Expo Go 限制）；同步冲突策略是简单 LWW，跨端并发修改同一笔记可能丢更新；`vectors.db` 等旧文件名残留。
- **质量点**：`simple-sync.ts` 与 `sync-store.ts` 体量大，是并发/冲突 bug 高发区；缺少端到端多设备同步测试。

### 接口与边界
- `sync-backend` 抽象（list/get/put/delete + 文件操作）把三种存储统一；`sync-store` 编排本地表 ↔ 远端快照。
- 依赖 A（DB/文件/HTTP/KV）。被设置页调用。
- 可单独优化：新增后端只实现 backend 接口；冲突策略可替换；LAN 协议可独立演进。

### 单独优化 / 学习切入点
- 读 `docs/sync-design.md` → `simple-sync.ts` → `sync-store.ts`，画一次“本地改动 → tombstone → 远端合并”的时序图。
- 可做：按实体字段级合并或版本向量替代整条 LWW；增加多设备模拟测试（内存 backend）。
- 可学：同步快照/墓碑模式、WebDAV/S3 签名、Tauri Rust axum 内嵌服务与主机发现。

### 竞品对照
- **Koodo Reader**：跨设备同步（库、进度、书签、书架、高亮、笔记），支持 WebDAV/S3 等备份与第三方导出（来源：koodoreader.com、github.com/koodo-reader/koodo-reader，官方，可信度高）。与 ReadAny 同步能力最接近，可对标其同步配置引导与冲突提示。
- **Readest**：跨设备同步（Plus 付费可能含云同步）与本地/自托管选项（来源：readest.com/docs、github.com/readest/readest，可信度中高；付费细节为公开站点信息）。
- **微信读书**：账号云同步进度、书签、笔记（来源：weread.qq.com、应用宝文章，可信度中高）。
- **Calibre-Web / KOReader**：Calibre-Web 提供 Web 书库与阅读进度，KOReader 支持与 Calibre/Koodo 联动（来源：github.com/janeczku/calibre-web、koodo roadmap，可信度中）。可借鉴服务端集中式书库与开放协议。

---

## 13. 部件 L：桌面外壳与 Rust 桥

### 负责什么
- 桌面窗口/菜单/更新器/单实例；通过 Tauri 插件暴露 SQL、文件、对话框、HTTP、WebSocket 等；内置 CLI 桥接；无边框标题栏等。

### 现在代码在哪
- `packages/app/src-tauri/`（Rust 约 2063 行）：
  - `lib.rs` 注册插件与 commands：db/storage/sync/`readany_cli`。
  - `readany_cli.rs`（约 1504 行）把内置 CLI actions 桥接给前端。
  - `sync/{commands.rs,lan_server.rs}`。
  - `db/schema.rs`。
  - `tauri.conf.json`（v1.3.5，identifier `com.readany.app`）。
- 插件：single-instance、opener、sql、fs、dialog、updater、process、http、websocket、window-state。
- 前端：`packages/app/src/App.tsx`、`AppLayout/TabBar/Sidebar`、标题栏、`components/reader/*`、`pages/*`。

### 完成度与质量问题
- **已可用**：桌面端可构建（`pnpm --filter app build` 通过），Tauri 插件齐全，内置 CLI/CLI 桥齐备。
- **质量问题**：
  - `readany_cli.rs` 体量大且与 TS CLI 存在逻辑边界（哪些命令走 Rust 哪些走前端需文档化）。
  - `db/schema.rs` 建表残留 `chunks` 与旧字段，与 core schema 漂移（见部件 A）。
  - `Cargo.toml` description 仍含旧 AI 描述；部分 Tauri 插件（如 http/websocket）需确认纯阅读版是否仍必要。
  - 无桌面端自动化 UI/E2E 测试。

### 接口与边界
- 前端只通过 `tauri-platform-service` 与少量 invoke commands 与 Rust 交互；Rust 不承载业务逻辑（除同步/LAN 与 CLI 桥）。
- 依赖 A（平台契约）、K（sync Rust 实现）。
- 可单独优化：Rust 层接口窄，适合做安全/性能/打包优化，不影响前端业务。

### 单独优化 / 学习切入点
- 为 invoke commands 补契约清单和类型生成；把 `readany_cli.rs` 与 TS CLI 的职责边界画清。
- 可学：Tauri 2 插件体系与权限配置、内嵌 axum 服务、跨语言进程调用。

### 竞品对照
- **Readest**：Tauri 2 跨平台桌面/移动，现代 UI 与同步（来源：github.com/readest/readest，官方，可信度中高）。可对标其打包、更新和移动端复用。
- **Koodo Reader**：Electron 桌面 + RN 移动 + Web（来源：koodo-reader 仓库/官网，可信度高）。Electron 资源占用更高；Tauri 是 ReadAny 的差异化优势，可学习其如何减小安装包与内存。
- **Thorium**：Electron + Readium Desktop（来源：edrlab/thorium-reader，可信度高）。
- **Calibre**：Qt 桌面，工程成熟但技术栈重（来源：calibre 官网，可信度中高）。

---

## 14. 部件 M：移动端外壳

### 负责什么
- Expo/React Native 应用：路由（Onboarding、Tabs、Reader、BookDetails、Stats、Badges、Appearance/TTS/Sync/About/Feedback/FeedbackDetail/FontSettings/WebDavImportBrowser、FullScreenNotes 等）、本地文件服务器、大文件元数据提取、本地文件/权限处理、推送更新检查。

### 现在代码在哪
- `packages/app-expo/src/`：`ReaderScreen.tsx`（2005 行）、`RootNavigator`、各 Screen、`hooks/use-reader-bridge.ts`、`stores/{library-store,settings-store,tts-store}.ts`。
- 原生/平台：`src/lib/reader/local-file-server.ts`、`lib/metadata-extractor.ts`、`lib/platform/{expo-speech-player,track-player-*}`、`lib/ruby/dict-service-mobile.ts`。
- 资源：`assets/reader/reader.template.html` + 构建产物 `reader.html`。
- 构建：`scripts/build-reader.js`、native variant 配置脚本、cache 清理。
- 关注页面：`AppearancePage.tsx`（AI→Sync 修复）、AboutScreen 描述待清理、Onboarding 文案待清理。

### 完成度与质量问题
- **已可用**：tsc 通过（`@readany/app-expo exec tsc --noEmit` EXIT 0），核心阅读/书库/设置/TTS/同步页面齐全。
- **质量问题**：
  - 无单元测试；与桌面代码重复度高（`library-store`/`settings-store`/渲染模板）。
  - `ReaderScreen.tsx` 过大，含死代码（`goBackToPreviousLocation`/`canGoBack`、未使用的 `i18n`）。
  - 刚清理章节翻译桥接；仍有 Onboarding Welcome/Complete 的 AI/translation 文案、About 描述、本地翻译残留（`lib/ruby`、TTS、模板）待清理。
  - 移动设置与 core 漂移（见部件 F）。
  - LAN 服务器与后台 TTS 依赖原生能力，Expo Go 下能力受限（代码有提示）。

### 接口与边界
- 通过 `IPlatformService` 复用 core；WebView 桥接渲染层；原生模块仅暴露播放器/文件/网络能力。
- 依赖 A、D、E、F、J、K。
- 可单独优化：页面层与桥接协议解耦后，可逐步与桌面共享更多 core 逻辑。

### 单独优化 / 学习切入点
- 先清理残留文案/死代码；再给核心 helper 抽纯函数并补测试；考虑用共享 core settings-store 替换副本。
- 可学：Expo 路由、WebView 本地文件加载与本地 HTTP server、react-native-track-player 后台音频、大文件 range 解析。

### 竞品对照
- **Readest / Koodo Reader**：均提供移动端，且与桌面功能基本对齐（来源：官方仓库/站点，可信度中高）。ReadAny 可学习其“移动端不是缩水版”的一致性。
- **微信读书**：移动/墨水屏/平板体验与云同步打磨很细（来源：weread.qq.com、ink.qq.com，官方，可信度中高），但闭源且强社交/内容生态，不可直接照搬，可学习手势、听书、排版细节。

---

## 15. 部件 N：CLI / MCP / 外部接口

### 负责什么
- 终端操作书库与 EPUB 草稿（books/chapters/bookmarks/notes/highlights/knowledge/context/audit/tools/mcp/agent/skill/install/repair/uninstall/doctor/epub…/notes export/knowledge export）；暴露 MCP 工具与权限配置；面向外部 agent 的 skill 安装。

### 现在代码在哪
- `packages/cli/src/`：`bin/readany.ts`、`commands.ts`（1240+ 行）、`data.ts`、`mcp.ts`、`tool-registry.ts`、`profiles.ts`、`skill.ts`、`doctor.ts`、`audit-log.ts`、`install.ts`、`paths.ts`、`platform/`。
- 文档：`docs/readany-cli/README.md`。
- 测试：`packages/cli/src/*.test.ts`（7 个测试文件）。

### 完成度与质量问题
- **半成品/清理未完成（现状实测）**：
  - `pnpm --filter @readany/cli build` 通过。
  - `tsc`/check 失败：`TS2322: Type '"rag.search"' is not assignable to type 'PermissionScope'`（`profiles.ts`、`tool-registry.ts`）。
  - 测试失败：3 个文件失败、63 failed / 69 passed，典型错误 `SqliteError: no such table: chunks`（`mcp.test.ts` 的 `seedBook` 等），因 RAG 表已删除但测试/代码仍引用。
  - 残留具体位置：`packages/cli/src/mcp.ts:433`、`tool-registry.ts:374`、`profiles.ts:27` 仍含 `rag.search`；`commands.ts:12/958` 注释；`skill.ts:45/109` 仍描述 RAG 与 `readany rag search`；验收脚本引用 `rag.search`/`chunks`；`mcp.test.ts` seed chunks；`build-smoke`/commands 测试的 RAG 期望；`docs/readany-cli/README.md` 仍大量描述 RAG/外部 AI。
- **产品决策点**：纯阅读版是否保留 CLI 的 MCP/skill/外部 agent 接口（以及 `agent`/`skill`/`mcp` 命令）需要用户拍板；若保留，需修好并重写文档；若移除，需同步删命令、权限、测试和 docs。

### 接口与边界
- CLI 独立进程，直接读 `readany.db` / 书库文件（`paths.ts` 决定路径），不依赖桌面/移动 UI；MCP server 是对外协议层。
- 依赖 A（db 语义/路径）、C（EPUB 操作）、H（knowledge search）。
- 可单独修：本部件有清晰边界与现成测试，适合作为“恢复绿灯”的独立任务。

### 单独优化 / 学习切入点
- 先最小修复：移除/隔离 `rag.search`、`chunks` 测试与文档过时内容，让 check/test/build 全绿。
- 梳理 `commands.ts` 与 `readany_cli.rs` 的重复与调用关系。
- 可学：MCP 工具注册与权限模型、CLI 审计日志、EPUB 草稿事务/undo 设计。

### 竞品对照
- **Calibre**：`calibredb`/`ebook-convert` 等成熟 CLI，是本地书库自动化的标杆（来源：calibre 官网，可信度中高）。
- **KOReader / Foliate**：偏 GUI，CLI 能力有限（公开资料，可信度中）。
- **Readium/Thorium**：面向协议与工具包，非终端书籍编辑（官方仓库，可信度高）。
- 说明：竞品少有 ReadAny 这种“可写回 EPUB + MCP/skill”面向 agent 的 CLI；若产品决定保留，这是差异化能力；若定位纯阅读，则应果断裁剪并更新文档。

---

## 16. 部件 O：反馈 / 更新 / 文档站 / 工程流水线

### 负责什么
- 应用内反馈（本地日志、每日 3 次限制、Cloudflare Worker 转发 GitHub Issue）；更新检查（GitHub Releases latest、24h 节流、semver 比较；桌面 Tauri updater；移动 UpdateDialog）；文档站（Astro + Starlight + Tailwind，GitHub Pages）；发布与同步工作流。

### 现在代码在哪
- 反馈：`core/src/feedback/feedback-service.ts`、`packages/feedback-worker/`、桌面 `FeedbackSettings`、移动 `FeedbackScreen`/`FeedbackDetail`。
- 更新：`core/src/update/update-checker.ts`、桌面 `UpdateNotification`/`AboutSettings`、移动 `use-update-checker`/`UpdateDialog`/`AboutScreen`。
- 文档站：`website/`。
- 工作流：`.github/workflows/`（website、release Tauri+EAS、deploy-worker、update-homebrew、sync-cnb）、`.cnb.yml`（CNB/GitHub 同步与自动 assign）。
- 测试：core 54 文件 / 376 tests（通过）、cli 7 文件（部分失败，见 N）；`packages/app`/`packages/app-expo` 无单元测试。
- 质量工具：Biome（基线 974 errors / 195 warnings）；`app build`、`cli build`、`app-expo tsc` 通过。

### 完成度与质量问题
- **已可用**：反馈、更新检查、文档站、发布流程。
- **质量问题**：
  - **无 PR/push 自动测试 CI**（只有发布相关 workflow），改动靠本地手跑；lint 基线噪声大（974 errors），实际上无法作为门禁。
  - 文档大量过时/死内容：`CODE_WIKI.md`（仍提 chunks/skills/AI）、`docs/skills-design.md`（已删除 AI skill 设计）、`docs/readany-cli/README.md`（RAG/外部 AI）、`Cargo.toml` description、`skills-lock.json`、`assets/ai-chat-*.png` 未引用、README 比较表旧文案。
  - 移动端 About/Onboarding 文案残留 AI/翻译；桌面死文件 `AskAIDialog.tsx` 与 `reader.askAI` key。
  - 反馈 Worker 与更新检查涉及外部网络服务，纯阅读离线场景下需确认默认行为与隐私说明（推断，建议核对隐私文档）。
- **无 `docs/` 中本说明书**：本文补齐部件级说明。

### 接口与边界
- 反馈/更新都是可选服务，接口窄；文档站与仓库 docs 独立；CI 独立于业务代码。
- 可单独优化：加最小 PR CI（install + core/cli build/test + app build + app-expo tsc），把 lint 降噪或改为增量检查。

### 单独优化 / 学习切入点
- 先建 CI 矩阵把现有绿灯固化（注意 CLI 当前红灯，需先修 N 或暂时允许失败并标注）。
- 清理文档与 i18n 残留可作为一个独立 PR，按“引用计数”删除。
- 可学：Cloudflare Worker 代理 GitHub Issue 的安全做法（防 token 泄露）、Tauri updater 签名流程、Astro Starlight 文档站。

### 竞品对照
- **Koodo / Readest / Thorium**：开源项目普遍有 README/文档站与 release workflow，Readest 文档站较系统（来源：readest.com/docs、koodo-reader 官网、edrlab 博客，可信度中高）。ReadAny 可借鉴其文档信息架构与发布说明规范。
- 工程门禁方面，成熟开源阅读器通常有 PR CI 与 lint 门禁（公开仓库常见实践，可信度中）；这是 ReadAny 当前明显短板。

---

## 17. 跨部件竞品总表

| 部件 | Koodo Reader | Foliate / foliate-js | Thorium Reader | Readium | Calibre | Readest | 微信读书 |
|---|---|---|---|---|---|---|---|
| 书库/导入 | 多格式书库、书架标签、备份同步 | 单文件打开，无书库 | 导入出版物，无强书库 | 不管理库 | 强书库+元数据 | EPUB/PDF 书库+同步 | 云端书库 |
| 转换/EPUB 写回 | 有限（Roadmap 扩展格式） | 无 | 无 | 无 | 强（ebook-convert/编辑） | 有限 | 云端不可导出 |
| 渲染引擎 | 自研 Web 渲染 | foliate-js 上游 | Readium Desktop | Readium 工具包 | 自带 viewer | 自研/Web | 自研闭源 |
| 标注/笔记 | 强，导出第三方 | 注释/词典 | EPUB/PDF 注释 | Decoration API | 元数据/编辑 | 注释+摘录 | 划线+想法+导出 |
| 搜索 | 书内+书库+词典 | 引擎搜索 | 书内搜索 | 工具包搜索 | 元数据搜索强 | 书内搜索 | 全书+AI 问书 |
| 统计 | 基础 | 无 | 有限 | — | 无 | 较丰富 | 强+社交 |
| TTS | 多 provider | speech-dispatcher | 系统 TTS | TTS 工具包 | 无/插件 | 设备/云端/自接 | AI 朗读+真人 |
| 同步 | WebDAV/S3 等 | 无 | 有限 | — | 无（第三方） | 跨端同步 | 账号云同步 |
| CLI/自动化 | 有限 | 无 | 无 | 工具包 | 强 CLI | 无 | 无 |
| 平台 | Win/Mac/Linux/Android/iOS/Web | Linux(GTK) | Win/Mac/Linux | 库 | 桌面/服务器 | 桌面/移动 | 移动/墨水屏 |

> 来源与可信度：
> - Koodo Reader：https://github.com/koodo-reader/koodo-reader 、https://www.koodoreader.com/ 、https://koodoreader.com/en/document/roadmap （官方仓库/站点，可信度高；具体功能细节以当前页面为准）。
> - Foliate / foliate-js：https://github.com/johnfactotum/foliate 、https://github.com/johnfactotum/foliate-js 、https://johnfactotum.github.io/foliate/ 、foliate FAQ（官方，可信度高）。
> - Thorium Reader：https://github.com/edrlab/thorium-reader 、https://blog.thoriumreader.com/desktop-3-5-0/ 、https://daisy.org/guidance/info-help/guidance-training/reading-systems/thorium-epub-reader-quick-start-guide/ （官方/权威机构，可信度中高）。
> - Readium：https://readium.org/kotlin-toolkit/ 、https://github.com/readium 、https://github.com/readium/webpub-manifest 、https://github.com/readium/web （官方，可信度高）。
> - Calibre：https://calibre-ebook.com/ （官网，可信度高；具体支持格式以官网为准）。
> - Readest：https://github.com/readest/readest 、https://readest.com/ 、https://readest.com/docs （官方，可信度中高）。
> - 微信读书：https://weread.qq.com/ 、https://weread.qq.com/r/weread-skills 、https://ink.qq.com/ 、应用宝/媒体文章（官方页面可信度中高；第三方文章细节可信度中）。
> - Apple Books / Kindle / SumatraPDF / Okular：未在本次核实官方技术文档，表中未逐项列出；相关描述属公开常识，可信度中，仅供方向参考。
> - 检索时间：2026-12-16。竞品信息会随版本变化，落地前请以官方最新为准。

---

## 18. 最值得先做 / 先学的 5 个点

1. **清理 CLI 的 RAG 残留并恢复绿灯**（部件 N）：`rag.search`、`chunks` 残留是最明确的“断掉的链条”，直接影响构建检查与测试；范围小、边界清晰。之后需要用户决定是否保留 MCP/skill/外部接口。
2. **统一数据 schema 与设置源**（部件 A/F）：三处 schema 漂移（core / `app/src/lib/db` / Rust `schema.rs`）与移动设置副本漂移是跨端隐性 bug 的根源；统一后可显著降低后续改动风险。
3. **把渲染宿主与桥接协议工程化**（部件 D/E）：给 `use-reader-bridge.ts` 与 `reader.template.html` 的协议加类型与契约测试，拆分模板业务；这是阅读器最核心、改动最频繁的部分。
4. **补最小 CI 门禁与垃圾清理**（部件 O）：PR CI（core/cli test+build、app build、app-expo tsc）固化质量；集中清理 AI/翻译残留（死文件 `AskAIDialog.tsx`、i18n key、过时 docs、未引用资源）。
5. **值得学习的现有模块**：`core/src/stats/`（事实→报告→视图的清晰分层与测试）与 `core/src/tts/`（多引擎 provider 抽象+播放游标）是仓库里工程质量最高的两块，适合作为其余模块重构的模板；竞品方面重点研究 **Readest**（同形态跨端阅读器）与 **Koodo Reader**（同步/导出/书库完成度），引擎层研究 **foliate-js** 上游与 **Readium** 的 Decoration/TTS 接口设计。

---

## 19. 待用户拍板 / 未决问题

1. 纯阅读版是否保留 CLI 的 MCP / skill / agent 外部接口？保留则修好并更新文档；不保留则移除相关命令与测试。
2. `EPUB_CONVERSION_PLAN.md` 的格式转换（DOCX/Markdown/HTML/PDF/MOBI/FB2/CBZ）是否继续投入？还是收窄支持的格式。
3. 是否需要跨书全文搜索/索引（纯阅读版的知识检索边界）。
4. TTS 的云引擎（Edge/DashScope/小米/OpenAI 兼容）是否保留为可选，还是只留系统语音；需求与隐私说明是否明确。
5. 同步的冲突策略是否要升级（当前 LWW），以及移动端 LAN 能力边界。
6. 两端的设置默认值以哪一端为准统一。

---

## 20. 维护说明

- 本文对应快照：`origin/main` = `1b690c9c`，本地修复分支 `fix/pure-reading-cleanup` = `12dacade`。
- 文中“已可用/半成品/未实现”的判断基于代码阅读与部分命令实测（已实测项：core test、app build、cli build、app-expo tsc、cli check/test 失败项、lint 基线）；其余标注为读代码推断，落地前请以最新代码复验。
- 建议每次大版本（如 tag）更新一次本说明书，并在改动某部件时顺手更新对应章节。
