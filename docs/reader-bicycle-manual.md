# 阅读器「自行车说明书」

> **这一版不是 ReadAny 的代码导览，而是一份以读者任务为中心、以竞品最佳实践为参照的阅读器设计说明书。**
> 即使没看过 ReadAny，也能读懂一个阅读器由哪些「部件」组成、每个部件要解决什么问题、有哪些设计取舍、谁做得最好、ReadAny 差在哪、接下来先修什么。
>
> - 手册对应代码快照：`h1s97x/ReadAny` 默认分支 `main`（`1b690c9c`，v1.3.5）+ 本地分支 `fix/pure-reading-cleanup`（`f3e8939d`）。远端 `pure-reading` 分支（`e0421ee6`）比 `main` 落后 302 个提交，本文按当前 `main` 与本地修复分支的代码判断。
> - 只依据 GitHub 可见代码/文档与公开网页；看不到用户本地未推送的改动。
> - 竞品资料查阅时间：**2026-12-16**。证据等级：**A** = 官方仓库/官方文档/官方帮助页或本次实际抓取；**B** = 本次读 ReadAny 代码/运行命令实测；**C** = 社区讨论或公开常识/推断。文中未标注的地方会明确写「推断」。

---

## 0. 怎么用这份说明书

- **想了解阅读器怎么设计**：看每章的「用户任务 → 设计维度与取舍 → 竞品最佳实践」，把它当作一份产品设计地图。
- **想改进 ReadAny**：看每章的「ReadAny 现状与差距（P0/P1/P2）」和「验收标准」，对照结尾的「影响力 × 成本」行动清单。
- **想学习实现**：看每章的「值得读/学的方法与资料」，先读资料，再对照代码路径。
- **想评估差异化机会**：看每章的「竞品也没做好的地方 / 可差异化机会」与结尾开放问题。

阅读器 = 一辆自行车：**车架**（数据、平台与渲染内核）决定稳不稳；**传动与刹车**（导入、排版、翻页、标注、搜索）决定好不好骑；**灯与码表**（同步、TTS、统计、导出）决定能不能走远路；**说明书和维修工具**（隐私、无障碍、测试、CLI/扩展）决定能不能长期信任和改造。

---

## 1. 整体分层与部件地图

```
用户任务层：找书 → 翻开 → 沉浸读 → 查/记 → 复习/导出 → 换设备 → 听书 → 看统计
─────────────────────────────────────────────────────────────
体验部件：书库与导入 | 渲染与首屏 | 排版/导航 | 标注/笔记/复习 | 搜索/查词
          TTS/听书 | 统计/目标 | 同步/续读 | 移动端适配 | 无障碍/国际化
─────────────────────────────────────────────────────────────
支撑部件：数据与平台抽象 | 桌面外壳(Tauri) | 移动外壳(Expo/WebView) | CLI/API
          工程可信度(CI/测试/文档/发布)
─────────────────────────────────────────────────────────────
内核：格式解析(EPUB/MOBI/FB2/CBZ/PDF) + foliate-js 渲染 + 本地 SQLite 数据
```

### 1.1 ReadAny 的 12 个可独立讨论的部件

| # | 部件 | 解决读者的什么问题 | ReadAny 主要代码位置 |
|---|---|---|---|
| 1 | 书库与导入 | 把书拿进来、整理好、找得到 | `app/src/stores/library-store.ts`、`app-expo/src/stores/library-store.ts`、`core/src/import/`、`core/src/epub/` |
| 2 | 渲染引擎与格式支持 | 能打开、打开快、复杂书不崩 | `packages/foliate-js/`、`app/src/components/reader/`、`app-expo/assets/reader/` |
| 3 | 排版、主题与导航 | 长时间读得舒服、翻得顺 | `core/src/reader/{keyboard,pagination,font-themes}.ts`、`core/src/stores/settings-store.ts`、`font-store.ts` |
| 4 | 标注、笔记与复习 | 把书变成自己的、以后找得到 | `core/src/db/*-queries.ts`、`core/src/stores/annotation-store.ts`、`core/src/export/` |
| 5 | 搜索、查词与跨书检索 | 忘了一个词/一句话时能找回来 | foliate 搜索、`core/src/knowledge/search.ts`、各端 SearchBar |
| 6 | 多端续读与同步 | 手机看到哪，电脑接着看 | `core/src/sync/`、`app/src-tauri/src/sync/` |
| 7 | TTS 与听书 | 通勤、做家务时也能「读」 | `core/src/tts/`、`app/src/lib/tts/`、`app-expo/src/stores/tts-store.ts`、`foliate-js/src/tts.js` |
| 8 | 统计、目标与徽章 | 知道读了多少、温和地坚持 | `core/src/stats/`、`app/src/components/stats/`、`app-expo/src/screens/stats/` |
| 9 | 隐私、离线与数据归属 | 不登录也能读、数据能带走 | 本地 SQLite、`core/src/services/platform.ts`、`core/src/utils/config-transfer.ts` |
| 10 | 无障碍、国际化与中文排版 | 更多人能读、中文读得讲究 | `core/src/i18n/`、`app/src/lib/ruby/`、`core/src/reader/keyboard.ts` |
| 11 | 跨端外壳与体验一致性 | 桌面和手机都是同一辆车 | `app/`（Tauri 2）、`app-expo/`（Expo/WebView） |
| 12 | 扩展性、CLI 与工程可信度 | 折腾得起来、坏了能修 | `packages/cli/`、`core/src/epub/`、`.github/workflows/`、测试 |

> 说明：ReadAny 还有一个很有特色的「可写回 EPUB + CLI/EPUB 草稿」能力（`core/src/epub/` 与 `packages/cli/src/commands.ts`），它既是扩展性部件的一部分，也是产品定位需要拍板的地方（见第 12 章与开放问题）。

---

## 2. 部件 1：书库与导入

### 2.1 用户要完成什么

- 第一次打开：把电脑里的 EPUB/PDF/TXT/MOBI/漫画导进来，封面和标题别乱。
- 长期使用：上千本书时不卡、能按标签/作者/最近阅读筛选、能找到「读到一半」的那本。
- 特殊来源：从云盘/WebDAV/OPDS/Calibre 书库/网页导入；换电脑或丢文件后能恢复。
- 读一次性的书：不想管理，直接「打开文件」读完就算。

### 2.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 怎么衡量做得好 |
|---|---|---|---|---|
| 书库形态 | 只做文件关联（无库） / 本地托管书库 / 自托管服务器（Kavita、Komga、Calibre-Web） | 无库最轻但不整理；托管库要拷贝文件与元数据面板；服务器要部署与维护 | 轻量阅读选无库+可选库；多设备/大书库选服务器 | 导入 100 本成功率、封面/标题正确率、查找时间 |
| 格式策略 | 只读原生支持格式 / 全格式借转换 / 导入即统一转 EPUB | 只读最诚实但格式受限；转换维护成本高，排版可能失真 | 主流 EPUB/PDF 优先；TXT/HTML/MD 转 EPUB；PDF 不转 | 各格式首开成功率、需转换格式的崩溃/排版投诉率 |
| 元数据 | 仅读文件内嵌 / 自动刮削在线元数据 / 手动编辑 + 去重 | 刮削依赖网络与来源，可能匹配错；手动最可控 | 本地优先 + 可选刮削 + 可编辑 | 元数据准确率、重复书目数、用户改元数据频率 |
| 文件管理 | 拷贝进库（占空间、可丢失恢复） / 只引用原路径（省空间、文件移动即失联） | 拷贝重；引用轻但易断链 | 桌面可默认引用+可选拷贝；移动需拷贝 | 缺书提示可恢复率、磁盘占用 |
| 书库规模 | 前端全量列表 / 分页+搜索索引 / 服务端查询 | 全量最简，大库卡顿；索引与虚拟列表增加工程 | <1000 本可前端；更大需索引与虚拟滚动 | 5000 本首屏时间、滚动帧率、搜索延迟 |

### 2.3 竞品谁做得最好、具体怎么做

- **Koodo Reader：格式覆盖与「导入—同步—导出」生态最全的本地阅读器之一。**
  - 具体：格式支持 EPUB/PDF/DRM-free MOBI/AZW/AZW3/TXT/FB2/UMD/CHM/CBR/CBZ/CBT/CB7/PPT/PPTX/XPS/OXPS/DjVu/OFD/CAJ（导入时转 PDF）/MD/DOCX/DOC/RTF/HTML/XML/XHTML/MHTML；支持 Windows/macOS/Linux/Android/iOS/Web；可从 OneDrive/Google Drive/MEGA/Yandex/Box/FTP/SFTP/WebDAV/SMB/Object Storage 导入与同步；支持 OPDS 与把自己的库变成 OPDS feed；浏览器扩展保存网页；有库快照/版本控制、密码/PIN/Windows Hello/Touch ID、内置 Paddle/Tesseract OCR；一键导出全部书籍。
  - 来源：Koodo Reader GitHub README（https://github.com/koodo-reader/koodo-reader ，官方，A）。
  - 可借鉴：把「来源」当一等公民（本地/云盘/OPDS/浏览器扩展），并在导入阶段处理格式与 OCR，而不是打开时才报错。
- **Kavita / Komga：自托管书库的标杆，强在「服务器扫描 + 元数据 + 多端阅读器 + OPDS」。**
  - Kavita 具体：自托管 EPUB/PDF/漫画库；内置单页/双页/webtoon 阅读器；扫描文件名与 `ComicInfo.xml` 元数据，支持外部封面/简介/评分/评论；全文搜索与索引并可按元数据过滤；阅读列表、评分、Send to Kindle、文件夹监听自动导入、OPDS 1/2、REST API、OIDC/本地用户与权限/年龄分级。
  - Komga 具体：OPDS v1/v2，OPDS v1 还支持 OpenSearch 与 OPDS Page Streaming；支持读进度、合集、阅读列表、全文搜索、重复文件/页检测、KOReader/Kobo 集成。
  - 来源：https://www.kavitareader.com/ （官方，A）；https://komga.org/docs/guides/opds/ （官方文档，A）；Komga 文档目录中列出 Read progress/Full Text Search/KOReader（官方文档，A）。
  - 可借鉴：大书库靠「扫描 + 索引 + 过滤」而不是前端遍历；用户权限与家庭共享可以是自托管场景的加分项。
- **Readest：与 ReadAny 形态最接近（Tauri + foliate-js 现代化重写），把「接入在线书库」做得更完整。**
  - 具体：支持 EPUB/PDF/MOBI/KF8(AZW3)/FB2/CBZ/TXT/HTML/MD；书库管理/排序；OPDS/Calibre 集成访问在线目录；Web Page Clipping 与「From Web Novel」复用浏览器会话导入章节与图片；支持格式扩展与桌面文件关联。
  - 来源：Readest GitHub README（https://github.com/readest/readest ，官方，A）。
  - 可借鉴：OPDS/Calibre 是低成本接入大量书库的协议；网页剪藏扩展了「阅读材料」的边界。
- **Calibre：书库管理与格式转换的行业标杆。**
  - 具体：管理本地电子书库、元数据/封面、多格式转换（`ebook-convert`）、内置 E-book viewer、Content server 可在浏览器读库、插件生态；官方 What's New 提到内容服务器与 E-book viewer 的无障碍改进。
  - 来源：https://calibre-ebook.com/ 、https://calibre-ebook.com/whats-new 、https://manual.calibre-ebook.com/server.html （官方，A）。
  - 可借鉴：转换、元数据编辑、内容服务器是三个独立可组合能力，不必都塞进阅读器主进程。

### 2.4 ReadAny 现状与差距

**ReadAny 已有的好东西（B，代码阅读 + 构建实测）**
- 本地优先：桌面/移动书库都基于本地 SQLite + 文件；有去重 `core/src/import/import-dedupe.ts`、WebDAV 远端选书导入 `core/src/import/webdav-import-service.ts`、软删除 `deletedAt` 与缺书恢复（`MissingBookPrompt`/`InspectDeletedBookCandidate`/`reimportDeletedBook`）。
- 移动端大文件 EPUB 有 range 读取元数据提取（`app-expo/src/lib/metadata-extractor.ts`），体验意识不错。
- 格式列表覆盖 EPUB/PDF/MOBI/AZW/AZW3/CBZ/FB2/FBZ/TXT/UMD，TXT/UMD 有转 EPUB 实现。

**差距（按性质分类）**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 半成品 | 格式转换：`EPUB_CONVERSION_PLAN.md` 规划 Phase 1–6（DOCX/Markdown/HTML/PDF/MOBI/FB2/CBZ 转换器、批量等），但仓库没有 `core/src/convert` 目录，未实现（B） | 支持的格式名单大于实际可靠渲染/转换能力，用户导入冷门格式易踩坑 | P1 |
| 设计问题 | 桌面与移动各有一份约 1300 行的 `library-store.ts`，逻辑重复、行为易漂移（B） | 同一本书两端表现不一致、修一个 bug 要改两处 | P1 |
| 硬缺失 | 按可见代码未见 OPDS / Calibre / 库服务器接入 UI 或服务；未见浏览器剪藏/网页导入（B，推断） | 无法低成本接入大书库，扩展阅读材料来源能力弱 | P1 |
| 硬缺失 | 按可见代码未见库快照/版本控制、批量元数据编辑、文件夹监听、OCR；仅有 WebDAV 选书导入（B） | 大库整理与批量修 metadata 效率低 | P2 |
| 质量 | 桌面 `pdfjs-dist` 生成 PDF 封面，移动侧覆盖较弱；重复 schema 残留（`app/src/lib/db/schema.sql` 与 Rust `schema.rs` 仍含 `chunks`） | 移动封面/大库一致性风险 | P2 |

**竞品也没做好的地方 / 差异化机会**
- Koodo 支持格式极多但 Electron 资源占用高、信息架构偏重；Readest 的本地文件跨端同步在社区讨论里被指出「不会自动复制本地文件」（来源：Reddit r/ereader 帖子摘要，https://www.reddit.com/r/ereader/comments/1i1b56d/readest_a_modern_ebook_reader_application_with/ ，C，需实测确认）。
- 机会：ReadAny 可以做「轻量本地库 + 可选自托管同步 + 一键 OPDS/WebDAV 接入 + 缺书可恢复」的组合，不把读者锁进云。

### 2.5 建议的改进方向与验收标准

1. **先统一导入管线**（P1）：`选择文件 → 识别格式 → 提取元数据/封面 → 可选转换（TXT/HTML/MD→EPUB）→ 写库 + 拷贝/引用策略`，桌面/移动只做平台特化。
   - 验收：桌面/移动同一批测试书（EPUB/PDF/TXT/FB2/CBZ/MOBI）导入结果一致；重复导入 0 新增；封面/标题正确率 ≥ 95%；导入失败有明确原因。
2. **接入 OPDS/Calibre 只读目录**（P1）：不做远端写回，先做浏览/搜索/下载到本地库。
   - 验收：可连接一个公开 OPDS 目录，搜索、下载 3 种格式并入库；断网时有可读错误提示。
3. **大书库性能门槛**（P2）：虚拟列表 + 索引字段；5000 本模拟库首屏可交互 < 2s、搜索 < 300ms（桌面基准）。
4. **元数据编辑与批量修改**（P2）：可改标题/作者/标签/封面，支持多选改标签。
5. **明确格式承诺**（P1）：把「保证可读」「转换后可用」「仅实验」分三档写进 README/应用提示，不再把实验格式与主格式并列。

### 2.6 值得读/学的方法与资料

- 阅读 `core/src/epub/inspect.ts`、`validate.ts`、`core/src/import/import-dedupe.ts`；对照 EPUB 3 规范与 EPUBCheck 常见错误。
- 学 Calibre 的「元数据与转换分离」和 OPDS 2.0 规范（https://opds.org/ ）；参考 Komga/Kavita 的扫描/索引模型。

---

## 3. 部件 2：渲染引擎与格式支持

### 3.1 用户要完成什么

- 打开一本书，**第一页要快**，不要整本加载卡死。
- 复杂的 EPUB（多级目录、脚注、图片、表格、代码、竖排/固定布局）尽量还原；PDF 能缩放、翻页、选字；漫画能顺滑切页。
- 打开不可信的电子书时不能执行恶意脚本（安全）。
- 阅读位置能准确定位并恢复（CFI/页码/滚动位置）。

### 3.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 渲染底座 | 浏览器内核/WebView + JS 引擎（foliate-js/Readium Web） / 原生排版 | Web 方案跨端快、复用 CSS/JS，但依赖 WebView 性能与安全；原生更可控但每端重写 | 跨平台阅读器首选 Web 内核 + 松散接口 | 首章加载时间、内存、复杂 EPUB 通过率 |
| 引擎来源 | 直接用上游 foliate-js / 深度 fork / 自研 | 上游生态好但不稳定（foliate-js README 明说不稳定、API 可变）；fork 需承担合并成本；自研最贵 | 先薄 fork + 定期合上游；只保留必要改动 | 上游同步周期、回归 bug 数 |
| 格式覆盖 | 只支持 EPUB/PDF / 引擎支持多格式 / 导入转换 | 多格式越大越吸引人，但每个格式都是维护负担；转换可能破坏版式 | 主格式原生，次要格式转换或明确实验 | 各格式打开成功率、用户格式投诉 |
| PDF 方案 | 复用 foliate 的 PDF.js 适配（实验性） / 原生 PDF 引擎 | PDF.js 纯 JS 跨端但大文件/复杂标注弱；原生强但平台分裂 | 轻阅读用 PDF.js；学术/重标注另评估 | 50MB PDF 首开、缩放帧率、选字准确度 |
| 安全模型 | 允许书内脚本 / 禁脚本 + CSP / 沙箱 iframe | 允许脚本有安全风险；禁脚本安全但部分书功能受限 | 默认禁脚本 + 严格 CSP（官方建议） | 安全审计、无脚本执行验证 |
| 固定布局/漫画 | 单独 fixed-layout 渲染器 / 统一渲染 | 单独渲染器可控但代码多；统一简单但细节差 | 独立固定布局渲染器（foliate 已有） | 缩放/翻页准确度、双页/漫画模式 |

### 3.3 竞品谁做得最好、具体怎么做

- **foliate-js：模块化与定位模型最值得学习。**
  - 具体：把「书解析接口（book interface）」与「排版接口（renderer interface）」分开；各格式独立模块（EPUB/MOBI/KF8/FB2/CBZ/PDF 实验）；辅助模块 `overlayer.js` 画标注、`progress.js` 取进度、`search.js` 搜索、`dict.js` 加载 dictd/StarDict 离线词典、`opds.js` 解析 OPDS 1→2、`quote-image.js` 生成引文图片；分页用 CSS multi-column，二分查找当前可见 Range，内部 anchor 在窗口 resize 后仍保持位置；支持超过两栏、支持分页/滚动切换不重载；固定布局独立渲染器；明确提醒 EPUB 可含脚本，需 CSP 禁脚本（来源：https://github.com/johnfactotum/foliate-js ，官方 README，A）。
  - 可借鉴：**接口边界**（书/渲染/辅助模块解耦）和 **CSP 安全提醒**，这是许多阅读器缺失的工程意识。
- **Readest：把 foliate-js 现代化并做出了阅读体验差异。**
  - 具体：基于 foliate-js 用 Next.js 16 + Tauri v2 重写（作者自述），跨 macOS/Windows/Linux/Android/iOS/Web；支持滚动/分页、书内与当前书架搜索、注释/高亮/书签/笔记与 instant mode、脚注弹窗、代码语法高亮、Parallel Read 双书分屏、网页剪藏、DeepL/Yandex 划词翻译、TTS/有声书、Media Overlays/本地音频配对、跨平台同步与 KOReader 同步、完整键盘导航与 VoiceOver/TalkBack/NVDA/Orca 无障碍（来源：https://github.com/readest/readest ，官方 README，A）。
  - 可借鉴：把「阅读器」做成可扩展的沉浸空间（分屏、代码高亮、阅读尺/逐段/速读辅助是 README 列出的 Visual & Focus Aids）。
- **Thorium Reader：EPUB 标准与可访问性最强，覆盖出版物类型最广。**
  - 具体：支持 EPUB 2/3、EPUB 3 FXL、PDF（含打印）、DAISY 2.02/3、W3C/Readium 有声书、Divina、LCP 加密出版物；设置亮度/字体/字号/字距/行距/断词/晚间/分栏；OPDS 1/2 导航与认证；书签、页表、位置列表、保存阅读位置、全文搜索、Media Overlays、Read Aloud、EPUB 3 可访问性元数据、可分享标注；目标是为视障/阅读障碍者提供高可访问性，支持 JAWS/NVDA/VoiceOver（来源：https://www.edrlab.org/software/thorium-reader/ ，官方，A）。
  - 可借鉴：标准合规（FXL/Media Overlays/可访问性元数据）与无障碍是长期壁垒。
- **Koodo Reader：格式广、传统桌面/移动功能全**（来源：GitHub README，A）；**Moon+ Reader：移动端排版与手势/自动滚动控制极细**（如 24 种操作映射到 15 类事件、5 种自动滚动模式、亮度边缘滑动、5 种翻页动画；来源：https://www.moondownload.com/ ，官方，A）。

### 3.4 ReadAny 现状与差距

**已有的好东西（B）**
- 内置 `packages/foliate-js` fork（含 `tts.js`、`quote-image.js`、fixed-layout 定制），桌面 `ReaderView.tsx` 走 `File → DocumentLoader → BookDoc → FoliateViewer → <foliate-view>`，移动 `ReaderScreen.tsx` + WebView `reader.html`，两端共享 foliate 内核。
- 固定布局 PDF 缩放 0.5–3.0；移动端有本地文件服务器和 reader 模板构建脚本（`scripts/build-reader.js`）；核心阅读逻辑在 `core/src/reader/{pagination,progress,selection-note,annotation-order,keyboard,toc}.ts`。
- 刚修复纯阅读清理导致的移动端类型/语法错误，`pnpm --filter @readany/app-expo exec tsc --noEmit` 通过（本地 commit `12dacade`/`f3e8939d`）。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 设计问题 | 桌面 `FoliateViewer.tsx` 与移动 `reader.template.html` 各写一套宿主适配；`reader.template.html` 单文件很大（构建产物约 2MB 级别，模板逻辑多），协议靠字符串消息，易漂移（B） | 修一个交互要改两处，移动端回归风险高 | P1 |
| 设计问题 | 深度 fork foliate-js，上游 README 明说不稳定、API 可变（A）；fork 合并成本高，且安全 CSP 要求需确认落地（B，需核实 CSP 配置） | 安全与长期维护风险 | P0/P1 |
| 硬缺失 | 按可见代码未见 Media Overlays、DAISY、Divina、LCP、EPUB 3 可访问性元数据的系统性支持；未见平行阅读/代码高亮/阅读尺等增强（B，推断） | 相对 Readest/Thorium 的体验/标准差距 | P2 |
| 硬缺失 | 按可见代码未见完整竖排/RTL/分栏控制的 UI；注音仅部分支持拼音，日文/注音 TODO（`app/src/lib/ruby/` 注释） | 中文/东亚阅读不完整 | P2 |
| 质量 | 移动 Reader 存在死代码（如 `goBackToPreviousLocation`/`canGoBack`、未使用 `i18n`），AI/翻译残留刚清理一部分（B） | 维护噪声 | P2 |

**差异化机会**
- ReadAny 可把「安全（禁脚本 CSP）+ 轻量 Tauri + 本地优先 + 可写回 EPUB」做成不同于 Readest/Thorium 的定位；在中文竖排/注音/拼音标注上做深，是国际竞品普遍薄弱处。

### 3.5 建议的改进方向与验收标准

1. **固化引擎契约**（P0/P1）：定义 `foliate-view` 事件/命令的最小契约清单（load/relocate/selection/search/annotation/tts），桌面/移动桥接共用类型与契约测试。
   - 验收：一份契约测试覆盖 80% 桥接命令；移动端模板构建后自动跑；两端同一本书翻页/跳转/高亮位置一致。
2. **安全基线**（P0）：确认桌面 WebView 与移动 WebView 都启用严格 CSP 阻止书内脚本；写一份安全说明。
   - 验收：带脚本测试 EPUB 不会执行；正常书不误伤；安全文档可查。
3. **控制 fork 体积**（P1）：列出 ReadAny 相对上游 foliate-js 的改动清单，标注哪些可以配置化、哪些必须 fork，建立季度上游同步窗口。
   - 验收：能一键对比上游差异；合并冲突有记录。
4. **首屏与 PDF 性能基线**（P1）：10MB/100MB EPUB、50MB PDF、漫画各 3 本基准。
   - 验收：桌面首章可读 < 1.5s（普通 EPUB）、PDF 首屏 < 2.5s；移动端在基准机型无明显卡顿（给出设备型号与数据）。

### 3.6 值得读/学的方法与资料

- 必读：foliate-js README 的 Book/Renderer 接口、`paginator.js`（CSS 多栏 + 二分 + anchor）、`epubcfi.js`、`overlayer.js`、`tts.js`；ReadAny `app/src/components/reader/ReaderView.tsx` 与 `app-expo/src/hooks/use-reader-bridge.ts`。
- 安全：EPUB 规范 Scripted Content 章节与 CSP；MDN `Content-Security-Policy`。
- 标准：W3C EPUB 3、Readium Web Publication Manifest、DAISY 无障碍标准。

---

## 4. 部件 3：排版、主题与导航

### 4.1 用户要完成什么

- 长时间读不累：字号/行距/边距/字体/主题/亮度顺手，夜间不刺眼。
- 翻页/滚动/键盘/手势符合肌肉记忆；能看进度、剩余时间、章节标题。
- 好书不被默认设置糟蹋；重度用户能细调，新手不被设置淹没。

### 4.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 默认值 vs 可调性 | 少而精的默认 / 几十项细调 | 默认少易上手但重度用户不满；细调多容易劝退 | 分层：常用 6 项直接给，高级折叠 | 设置页跳出率、调整后留存、重置频率 |
| 全局 vs 单书设置 | 只有全局 / 全局+单书覆盖 | 单书覆盖灵活但要解释与清理；全局简单 | 阅读类默认支持「仅对本书」 | 单书覆盖使用率、跨书错乱 bug |
| 翻页模型 | 分页 / 连续滚动 / 两者可切 | 分页易定位但屏幕小受限；滚动适合 PDF/漫画/小屏 | 小说默认分页，PDF/网页/长文可滚动 | 模式切换成功率、进度记忆准确率 |
| 字体 | 仅内置 / 系统+内置+自定义导入 | 自定义字体涉及授权、加载性能、WebView 兼容 | 内置 2–3 套高质量 + 允许导入 | 字体渲染无闪烁、中文回退正确 |
| 主题 | 纯白/夜间 / 多主题+跟随系统 | 主题越多对比度越难保证；跟随系统省心 | 浅/深/纸/高对比+跟随系统 | 对比度达标率、夜间误触/眩光反馈 |
| 导航控件 | 只有按钮 / 点击分区+手势+键盘+音量键 | 点击区可自定义但易误触；默认固定区简单 | 默认合理区 + 可配置 | 误翻页率、键盘/读屏可达性 |

### 4.3 竞品最佳实践

- **Moon+ Reader：移动端控制粒度与手势是「老牌重度阅读器」的典型。**
  - 具体：24 种自定义操作覆盖 15 类事件（点击屏幕、滑动、硬件按键映射到搜索/书签/主题/导航/字号等）；5 种自动滚动模式（滚动窗帘、按像素/行/页）与实时速度控制；左缘滑动调亮度；5 种翻页动画；10+ 主题、日/夜切换、护眼选项；支持 46 种语言（来源：https://www.moondownload.com/ ，官方，A）。代价是设置极多，新手学习成本高。
- **Readest：把「沉浸」做出新意且不牺牲可访问性。**
  - 具体：滚动/分页切换、字体/布局/主题/主题色定制；Visual & Focus Aids：阅读尺、逐段阅读模式、速读；完整键盘导航与屏幕阅读器支持（来源：GitHub README，A）。
- **Koodo Reader：桌面/移动布局选项齐全**：单栏/双栏/连续滚动、竖排布局、字号/字体/行距/段距/背景/文字色/边距/亮度、夜间与主题色、高亮下划线加粗斜体阴影（来源：GitHub README，A）。
- **Apple Books：默认排版「少即是多」+ 目标激励融入首页**；支持每日阅读分钟数/年度书本数目标、连续阅读、辅导通知，可关闭目标或清除阅读数据（来源：https://support.apple.com/guide/iphone/set-reading-goals-iph6013e96f4/ios ，官方，A）。可借鉴其默认排版与「可关闭」的良性激励。

### 4.4 ReadAny 现状与差距

**已有的好东西（B）**
- core 有较完整的 `ReadSettings`（字号、行高、字体主题、视图模式、分页布局、固定布局缩放、页边距、段间距、顶部标题进度、底部时间电量、音量键翻页、默认高亮色、跟随系统字号等）与 `resetToDefaults`；`core/src/stores/font-store.ts` 支持自定义字体与 `buildCustomFontFaceCSS`；`core/src/reader/{keyboard,pagination,progress,font-themes}.ts` 抽出平台无关逻辑；桌面点击区 37.5/25/37.5；窗口 resize 有分页/进度设计（代码可见）。
- 移动端有独立设置面板、字体设置、音量键翻页（`useVolumeButtonPaging`）。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 设计问题 | 移动端 `app-expo/src/stores/settings-store.ts` 是独立副本，默认值已漂移：移动默认 `fontTheme: classic`、`double` 翻页，缺 `fixedLayoutZoom`/`followSystemFontScale`/`resetToDefaults`（B，代码对照） | 同一本书/同一用户桌面与手机观感不一致 | P0 |
| 半成品/缺失 | `FONT_THEMES` 仅 `system`/`Literata` 两套内置主题（B）；无按书籍单独覆盖设置（按可见代码未见，推断） | 中文/多语言排版选择少；单书特殊排版无解 | P1 |
| 质量 | 桌面旧 page/组件并存，残留 `.chat-markdown` CSS 与 AI/翻译文案；i18n 70 个 JSON 含大量未用 `ai_*`/`translation_*`/`skills_*`/`vectorize` key（B） | 包体/文案噪声，易出现错键 | P2 |
| 缺失 | 按可见代码未见竖排/RTL 控制、阅读尺/逐段/速读辅助（B，推断） | 对标 Readest/Koodo 有差距 | P2 |

**竞品也没做好的地方 / 差异化机会**
- Moon+ 设置极多但信息架构复杂，新用户易迷路；Readest 的进阶视觉辅助并非人人需要。ReadAny 可以做「3 套精心调校的中文默认排版 + 高级设置折叠 + 单书覆盖」的平衡。

### 4.5 建议改进方向与验收标准

1. **统一设置源**（P0）：移动端改为使用 `@readany/core` 的 `settings-store`（或共享 schema + 迁移），两端默认值一致；用一份迁移测试覆盖旧值升级。
   - 验收：同一 `ReadSettings` 在两端字段一致、默认一致；旧移动设置可无损迁移；`resetToDefaults` 两端可用。
2. **补 2–3 套高质量主题/字体预设**（P1）：如思源宋体/霞鹜文楷（参考 Readest 字体列表）搭配中文标点/首行缩进/两端对齐默认优化，并保证字体回退。
   - 验收：中英文混排无缺字、无「豆腐块」；段间距/缩进在 3 档字号下不崩。
3. **单书 override 与设置解释**（P1）：每本书记住排版；设置项用一句话解释影响。
   - 验收：改一本书字号不影响其他书；重置单书恢复全局。
4. **清理 i18n 与 CSS 残留**（P2）：按引用计数删除未用 key，建立 key lint。

### 4.6 值得读/学的方法与资料

- 读 `core/src/reader/{keyboard,pagination}.ts`、`core/src/stores/{settings-store,font-store}.ts`、`app-expo/src/stores/settings-store.ts` 做差异对比。
- 学 CSS 排版：中文标点挤压/避头尾（`line-break`、`text-spacing`）、`font-display`、可变字体；参考 W3C 中文排版需求（CLREQ）。

---

## 5. 部件 4：标注、笔记与复习

### 5.1 用户要完成什么

- 读到好句子立刻划高亮/写想法，不打断阅读；5 色分类或标签。
- 读完后能回顾、搜索、整理成笔记；导出到 Obsidian/Notion/Zotero/Anki；写文章时能引用并回到原文页码/位置。
- PDF 论文/技术书能划重点、看图表、写批注；多人/多端不丢。

### 5.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 定位与锚点 | CFI（EPUB 标准位置）/ 文本引用+上下文 / 页码 | CFI 精确但格式相关；文本引用跨版本稳但重复文本会歧义；页码只适合固定布局 | EPUB 用 CFI + 文本校验；PDF 用页坐标 | 重开书后标注定位成功率、错位率 |
| 交互模式 | 选中弹菜单 / 锁定高亮模式（连续划） | 弹菜单易发现但慢；锁定快但易误触 | 两者都要（Zotero 的做法） | 标注耗时、误触撤销率 |
| 笔记形态 | 纯文本 / 富文本 / Markdown / 块编辑器 | 富文本好看但导出难；Markdown 通用 | 存储结构化 + 导出 Markdown | 导出保真度、搜索命中 |
| 导出方式 | 文件导出 / 实时同步到第三方 / 公开 API | 文件简单但需手动；实时同步配置繁琐但省事 | 先文件导出 + 可插拔连接器 | 导出成功率、重复导出处理 |
| 复习闭环 | 不复习 / 导出到 Anki / 内置间隔重复 | 内置复习提升留存但增加复杂度；导出依赖外部工具 | 可选内置轻量「每日回顾」 | 回顾使用率、标注再访率 |
| 协作分享 | 私人 / 可分享标注 / 团队库 | 分享增加隐私与同步设计；研究/教学场景有价值 | 可选导出包/链接，云协作谨慎 | 分享链接打开率、隐私投诉 |

### 5.3 竞品最佳实践

- **Readwise Reader + Readwise：把「标注是主角」做到极致。**
  - 具体：可高亮图片、表格、富文本；键盘驱动阅读与标注；Ghostreader AI 对话/解释；高亮自动进 Readwise，**Daily Review 按间隔重复（spaced repetition）每天重现高亮**；导出/同步到 Obsidian/Notion/Roam/Evernote/Logseq 等；完整数据导出（文档 CSV、订阅 OPML、上传文件 zip、高亮与标注 Markdown）；公开 API、MCP server、CLI；全平台（Web/桌面/iOS/Android/电子墨水）+ 离线同步（来源：https://readwise.io/read ，官方，A）。
  - 可借鉴：**标注之后的「复习—导出—再使用」闭环**是多数阅读器的空白；ReadAny 本地数据完全可以做离线版 Daily Review，而不必做 AI。
- **Zotero：学术引用与 PDF 批注工作流的标杆。**
  - 具体：PDF 阅读器支持高亮/下划线两种模式：默认 unlocked 选中弹颜色，locked 先选颜色后每次选择自动创建（适合连续标注）；批注可加入笔记，自动带 PDF 页码链接与引用；笔记模板可定制；可从 PDF 批注一键生成子笔记/独立笔记；引文可插入 Word/LibreOffice/Google Docs；支持 9000+ 引文样式；可按合集/标签整理、保存搜索、同步与群组协作（来源：https://www.zotero.org/ 、https://www.zotero.org/support/pdf_reader ，官方，A）。
  - 可借鉴：锁定/非锁定两种批注模式、批注与笔记/引用的链接关系、笔记模板。
- **Koodo Reader：导出与外部知识工具链最丰富之一**：笔记/高亮导出 CSV/Markdown/HTML/TXT/PDF；同步到 Readwise/Notion/Obsidian/Joplin；自动同步单词到 Anki/Eudic；支持自定义 AI 模型做翻译/词典/摘要（来源：GitHub README，A）。可借鉴其「导出格式矩阵」和「用户自选外部服务」。
- **Kavita**：内置高亮/笔记，可在服务器用户间分享标注并导出 Obsidian（来源：Kavita 官网，A）；**Thorium**：可分享标注（shareable annotations），并支持 EPUB/PDF 注释（来源：EDRLab 页面，A；PDF annotations 见官方 release note 检索摘要 https://blog.thoriumreader.com/desktop-3-5-0/ ，A）。
- **Apple Books**：iCloud 同步阅读位置、书签、笔记、高亮（来源：Apple 支持页检索摘要，A）。**微信读书**：划线、想法、笔记与导出（官方 Skill 页面提及「查看个人划线和想法，导出」；来源：https://weread.qq.com/r/weread-skills ，官方，A/中）。

### 5.4 ReadAny 现状与差距

**已有的好东西（B）**
- core 有完整的查询与存储：`core/src/db/{highlight-queries,note-queries,bookmark-queries,session-queries}.ts`、`annotation-store.ts`/`notebook-store.ts`，阅读逻辑有 `annotation-order.ts`/`selection-note.ts`；导出器 `core/src/export/{annotation-exporter,notes-export,knowledge-export}.ts`，kind 支持 markdown/json/obsidian/notion；桌面有 `SelectionPopover`（5 色高亮/笔记/复制/TTS）、`HighlightPanel`、`NotebookPanel`、`NoteEditor`/`RichTextEditor`、`BookmarkRibbon`；移动有 `ReaderNoteViewModal`、`SelectionPopover`、书签下拉。
- 论文/学术方面：有 PDF 阅读基础（foliate PDF.js 适配）与 text selection 能力（代码可见），但无专门引用功能。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 硬缺失 | 无内置复习/间隔重复（Daily Review）；而 Readwise 已证明这是留存核心（B 推断，A 竞品证据） | 标注「存而不用」，长期价值低 | P1 |
| 半成品/设计问题 | 导出 kind 为 markdown/json/obsidian/notion，但按代码看是文本格式导出而非实时 API 集成（B，推断）；无增量导出/双向同步/冲突处理 | Obsidian/Notion 用户需要手动重复导出，易产生重复条目 | P1 |
| 硬缺失 | 按可见代码未见 Zotero/Calibre 引文格式导出、PDF 批注嵌入导出（B，推断）；无「锁定连续高亮」模式、无图片/表格区域标注 | 学术/精读场景弱于 Zotero/Readwise Reader | P2 |
| 质量 | 桌面死文件 `AskAIDialog.tsx` 与 `reader.askAI` i18n key 仍在；部分 `.chat-markdown`/翻译 selector 残留（B） | 维护噪声 | P2 |
| 验证缺失 | 标注定位/跨端一致依赖 foliate CFI，但无跨端定位回归测试（B） | 换设备/换字号后高亮可能错位（风险） | P1 |

**竞品也没做好的地方 / 差异化机会**
- 开源阅读器（Koodo/Readest/Thorium/Kavita）大多停在「高亮+导出」，内置「复习」只有 Readwise（云、付费）做得成熟；Zotero 强于学术但读闲书体验重。ReadAny 可做**本地离线、隐私友好的「每日回顾 + 导出到 Obsidian/Anki」**，并保留轻量阅读体验，这是清晰差异化。
- ReadAny 的 `core/src/epub/` 可写回 EPUB + diff/undo 是罕见能力：可以扩展成「标注写回 EPUB」或「干净导出带注释 EPUB」，竞品少有。

### 5.5 建议改进方向与验收标准

1. **可验证的标注定位**（P1）：写入时保存 CFI + 文本片段/前后上下文摘要；恢复时校验并在失配时降级按文本搜索定位并提示。
   - 验收：同一本书在桌面/移动、改字号/改主题后 50 条标注定位 100% 成功；模拟改字体/分页后不漂移；失配时有可见提示。
2. **本地每日回顾**（P1）：从高亮/笔记按间隔重复抽卡（可关闭、可设每日上限），无需账号网络；结果可导出 Anki CSV。
   - 验收：1000 条高亮生成今日 10 条；状态本地持久化；完全离线可用。
3. **导出模板与增量导出**（P1）：Obsidian（frontmatter/双链/来源位置）、Markdown、JSON、CSV、Anki、Zotero RIS/BibTeX（若做学术）；按书增量导出，不重复。
   - 验收：同一本书导出两次不产生重复块；导出含书名/作者/章节/位置/高亮/笔记；可被 Obsidian 正确打开。
4. **锁定连续高亮 + 笔记模板**（P2，向 Zotero 学）：减少连续标注的点击。
5. **清理死代码与 key**（P2）。

### 5.6 值得读/学的方法与资料

- ReadAny：`core/src/db/highlight-queries.ts`、`note-queries.ts`、`core/src/reader/annotation-order.ts`、`selection-note.ts`、`core/src/export/annotation-exporter.ts`。
- Zotero PDF Reader 文档（https://www.zotero.org/support/pdf_reader ）与 note templates；Readwise Daily Review 产品说明（https://readwise.io/read ）；间隔重复算法可参考 SM-2/FSRS 公开资料。

---

## 6. 部件 5：搜索、查词与跨书检索

### 6.1 用户要完成什么

- 记得一句话但忘了在哪：书内全文搜索快速定位并高亮命中。
- 记得读过某个观点：跨书/笔记/高亮搜索。
- 遇到生词/术语：查词典（最好离线）/Wikipedia，不切应用。
- 大书库：按标题/作者/标签/进度筛选，输入即出结果。

### 6.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 书内搜索 | 即时扫描 DOM / 预建章节文本索引 | 即时省事但慢（foliate-js 自述其搜索极慢，需增量加载）；预索引快但占空间/需同步 | 普通书即时+增量；专业书可选索引 | 50 万字书搜索耗时、内存 |
| 跨书搜索 | 无 / 只搜书名作者 / FTS 索引全文 | FTS 强但索引更新与隐私/存储成本；无索引简单但找不到内容 | 笔记+高亮先 FTS；全文可选构建 | 索引构建时间、查询延迟、磁盘占用 |
| 查词 | 系统词典 / 内置离线词典包（StarDict/dictd/MDX） / 在线 Wikipedia | 离线包体积大但隐私快；在线依赖网络；系统词典语言有限 | 离线包为主 + 可选在线 | 查词成功率、包体积、离线可用 |
| 搜索语义 | 关键词/字面 / 模糊/去变音 / 向量语义 | 字面可控；模糊需分词；向量成本高且需模型 | 本地先用字面+模糊（Intl 分词）；语义作为可选实验 | 查全率/查准率、延迟 |
| 搜索范围 | 仅当前书 / 当前书架 / 全库含笔记 | 范围越大越复杂；用户通常先当前书再全库 | 分层：书内→书库→笔记/高亮 | 用户点击结果后跳转成功率 |

### 6.3 竞品最佳实践

- **foliate-js**：`search.js` 可独立用于任意字符串数组搜索，不限匹配跨字符串数量；基于 `Intl.Collator` 和 `Intl.Segmenter` 支持忽略变音与整词匹配；作者明确说「非常慢，建议增量加载结果」；`dict.js` 支持 dictd 与 StarDict 离线词典（需自备 inflate）；`opds.js` 支持 OPDS 搜索参数（来源：foliate-js README，A）。可借鉴：把搜索/词典做成独立模块，不绑死 UI。
- **Readest**：README 列出「Full-Text Search: Search inside a book or across the current library shelf」；词典支持内置来源+导入本地包（含 Yomitan ZIP/RDICT）+ Wikipedia（来源：GitHub README，A）。这是「书内 + 书架 + 离线词典」三件套的开源标杆。
- **Koodo Reader**：本地 MDX 词典、内置 50+ 插件（翻译/词典/TTS）、浏览器扩展（来源：GitHub README，A）。
- **Kavita / Komga**：服务器端索引的 **全库全文搜索**，可按元数据过滤；Komga OPDS v1 带 OpenSearch 按系列搜索（来源：Kavita 官网、Komga 文档，A）。适合上千本/漫画库，但依赖服务部署。
- **Readwise Reader**：浏览器扩展 + 极快全文搜索，作者声称即使离线、只记得一个词也能找到（来源：readwise.io/read ，官方，A/营销表述）。
- **Zotero**：按合集/标签整理、保存搜索（saved searches）自动填充相关材料（来源：zotero.org，A），是知识库检索的另一种形态。

### 6.4 ReadAny 现状与差距

**已有（B）**
- 书内搜索走 foliate `view.search`（桌面 `SearchBar.tsx`，移动 `reader.template.html`）；
- 书库搜索是前端 filter 标题/作者/标签；
- `core/src/knowledge/search.ts` 是纯本地关键词/模糊扫描 books/notes/highlights，目前只有 CLI 使用；AI/RAG 清理后已无向量检索。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 硬缺失 | 无跨书全文索引/搜索 UI；知识搜索仅 CLI，桌面/移动读者用不到（B） | 「读过但找不到」是核心痛点；与 Kavita/Readest/Readwise 差距 | P1 |
| 硬缺失 | 按可见代码未见查词/词典/Wikipedia 入口（仅有拼音注音 `lib/ruby`，不是查词）（B，推断） | 外语/学术阅读体验缺口 | P1 |
| 质量 | 书内搜索依赖 foliate-js 自述「极慢」的实现，无增量/取消/性能基准（B + A 上游说明） | 长书搜索卡顿/无响应 | P1 |
| 断链 | RAG 清理后残留导致 CLI 失败：`profiles.ts`/`tool-registry.ts`/`mcp.ts` 仍含 `rag.search` 导致 `TS2322`；测试 `mcp.test.ts` 等因 `no such table: chunks` 63 failed（B，已实测） | 工程红灯，接口/文档误导 | P0 |

**竞品也没做好的地方 / 差异化机会**
- 绝大多数开源阅读器没有「跨书全文检索 + 本地离线词典 + 隐私不上云」的完整组合；Readest 有书内/书架搜索和词典，但跨全库全文索引不如 Kavita/Calibre 服务器。ReadAny 可在 **本地 SQLite FTS5** 上做轻量跨书索引（可选增量），并利用 foliate `dict.js` 做离线词典包，完全离线、零账号。

### 6.5 建议改进方向与验收标准

1. **先修绿灯**（P0）：移除/隔离 `rag.search` 权限、`chunks` 测试与 CLI 文档中的过时 RAG 描述，让 `check/test/build` 全绿（保留/移除 MCP/skill 见开放问题）。
2. **书内搜索工程化**（P1）：结果增量返回、可取消、当前命中高亮/计数、键入防抖；长书搜索不阻塞 UI。
   - 验收：50 万中文字搜索首屏结果 < 500ms（增量）、可随时取消；内存不持续增长。
3. **本地跨书索引（可选开启）**（P1）：SQLite FTS5 索引书名/作者/笔记/高亮（先做笔记与高亮，全文可选），支持按书/全库过滤；索引可重建/删除/不联网。
   - 验收：1000 本书（或 10 万条标注）索引构建后台完成、可取消；查询 < 300ms；删除索引后无残留数据；离线可用。
4. **离线词典查词**（P1）：接入 foliate `dict.js` 或兼容 StarDict/XML 词典包；选中文本查词弹层；支持中英词典导入。
   - 验收：离线导入 1 本词典后可查 100 个样例词；查词 100% 离线；不误触发（长按选词 vs 查词区分）。

### 6.6 值得读/学的方法与资料

- foliate-js `search.js`、`dict.js`、`text-walker.js` 源码与 README；ReadAny `core/src/knowledge/search.ts`、`app-expo/assets/reader/reader.template.html` 搜索部分。
- SQLite FTS5 文档（https://www.sqlite.org/fts5.html ）；分词/大小写/变音处理可参考 Unicode UAX #29 与 `Intl.Segmenter`。

---

## 7. 部件 6：多端续读与同步

### 7.1 用户要完成什么

- 在家电脑读到第 12 章，通勤手机打开直接到第 12 章同一段。
- 高亮、笔记、书签、阅读进度、封面/书籍文件都能带走；离线也能读能改，联网后合并。
- 不用注册账号/付费云；或者至少能自托管到自己的 WebDAV/S3/局域网。
- 两台设备同时改了同一本书/同一条笔记时，不静默丢数据。

### 7.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 同步拓扑 | 账号云（厂商服务器） / 自托管后端（WebDAV/S3/局域网） / P2P 局域网 / 手动导出 | 账号云省心但隐私/成本；自托管自由但要配置；局域网快但需同网；手动最可靠但麻烦 | 本地优先 + 自托管可选 + 手动配置导出 | 首配成功率、同步成功率、数据归属 |
| 数据单元 | 整库快照 / 每设备增量 JSON / 按实体记录 + 墓碑 / CRDT | 快照简单但冲突大；每设备增量+墓碑(LWW)较简，但并发会丢更新；CRDT 强但复杂 | 现阶段 per-device JSON+tombstone；中期字段级/版本向量 | 冲突丢失率、日志可诊断性 |
| 冲突策略 | 最后写入赢(LWW) / 字段级合并 / 版本向量/CRDT / 手动选 | LWW 简单；字段合并需按实体设计；CRDT 维护成本高 | 笔记正文/高亮位置字段级合并，阅读进度取最新 | 并发修改测试通过率 |
| 同步范围 | 只进度 / 进度+标注 / 全部含书文件与封面 | 含书文件占用大、上传慢；只进度快但换机要重导 | 分层开关（元数据/文件/封面可关） | 流量/首同步时间 |
| 安全 | 明文 WebDAV / HTTPS+TLS / 端到端加密 | 加密安全但密钥管理与恢复难；明文依赖传输安全 | 至少 HTTPS 提示；可选加密（明确密钥责任） | 密钥不泄露、断网/证书错误提示 |
| 触发与反馈 | 仅手动 / 自动定时 / 改动即同步 | 自动省心但耗电/冲突多；手动可控但忘同步 | 自动+可暂停+清晰状态/日志 | 同步延迟、失败原因可读性 |

### 7.3 竞品最佳实践

- **Koodo Reader：同步/备份后端覆盖最广的本地阅读器。**
  - 具体：同步与备份数据到 OneDrive、Google Drive、Dropbox、iCloud、MEGA、pCloud、Yandex Disk、Box、FTP、SFTP、WebDAV、SMB、Object Storage；从这些来源导入书；与 KOReader 同步阅读进度；库快照/版本控制；阅读数据不主动上传、无追踪（来源：GitHub README，A）。
  - 可借鉴：后端抽象 + 配置向导；「快照/版本」给用户后悔药。
- **Readest：跨平台同步与 KOReader 互通，社区反馈也暴露了期望落差。**
  - 具体：README 声明同步书籍文件、阅读进度、笔记、书签，支持与 KOReader 设备同步进度/笔记/书签；Reddit 讨论摘要提到「Readest syncs reading progress, annotations, and other metadata across devices, but local files are not duplicated automatically」（来源：GitHub README A；Reddit r/ereader 帖摘要 C，需实测确认）。
  - 可借鉴：把「同步范围」说清楚（元数据/文件分别说明），避免用户误以为换机自动有书。
- **Kavita / Komga：服务器为单一事实源，天然多端一致。**
  - 具体：服务器保存书库/进度/阅读列表/标注；Kavita 支持进度同步到 AniList/MAL/Mangabaka/Hardcover（Kavita+ 付费）；Komga 支持 KOReader/Kobo 与 OPDS；两者都提供 API（来源：Kavita 官网 A；Komga 文档/搜索摘要 A/C）。
  - 可借鉴：服务端统一元数据 + 客户端只读/上报进度，冲突少；但部署门槛高，不适合所有人。
- **Apple Books / Kindle / 微信读书：账号云同步的体验标杆。**
  - Apple Books 用 iCloud 同步阅读位置、书签、笔记、高亮、收藏与 PDF（来源：Apple 支持页检索摘要，A）。
  - Kindle 有 Whispersync for Books 同步设置（来源：https://www.amazon.com/gp/help/customer/display.html?nodeId=GGFEXXS8Z7DPJSTN ，官方帮助，A）。
  - 微信读书多设备同步书架、进度、笔记，账号体系（来源：https://weread.qq.com/ ，官方，A）。
  - 可借鉴：同步状态对用户可见、跨端默认一致；代价是数据在云上。
- **Moon+ Reader**：支持 Dropbox/WebDAV 备份与恢复，同步手机/平板间阅读位置、书签、高亮、笔记（来源：https://www.moondownload.com/ ，官方，A）。

### 7.4 ReadAny 现状与差距

**已有（B）**
- `core/src/sync/` 支持 WebDAV、S3（R2/OSS/COS/MinIO 路径样式）、LAN 三种后端；`simple-sync.ts` 用每设备增量 JSON `device-{id}.json` + `sync_tombstones` 做 LWW 合并 + 文件/封面同步；有 `sync-backend-factory`、`sync-adapter`；
- 桌面 Tauri Rust `sync/{commands.rs,lan_server.rs}` 用 axum 起局域网服务器，支持 `sync_vacuum_into`/`integrity_check`/`hash_file`/`get_local_ip`；移动有 `SyncSettingsScreen`、`ConfigTransfer`；`core/src/utils/config-transfer.ts` base64 token 配置导入导出；`docs/sync-design.md` 有设计文档；
- core 有 `webdav-client`、`sync-store` 等测试；`reading_sessions` 等在主库同步表中。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 设计问题 | 冲突策略是整条记录 LWW（`simple-sync.ts` + tombstones），两台设备并发改同一笔记/高亮可能静默丢更新；无冲突 UI/合并记录（B） | 数据丢失风险，信任受损 | P0/P1 |
| 半成品/需核实 | `docs/sync-design.md` 中的 TLS/mDNS 等设计可能未全部落地（推断，需逐项对代码核实）；移动端 LAN server 依赖原生能力，Expo Go 下受限（代码有提示） | 宣传/设计预期与实际不符 | P1 |
| 质量 | `sync-store.ts`（约 960 行）与 `simple-sync.ts` 体量大，缺多设备端到端测试；`desktop-library-root.ts` 仍列旧 `vectors.db`（B） | 同步 bug 难回归、旧文件残留 | P1 |
| 缺失 | 无 KOReader/OPDS/Kindle 生态互通；无端到端加密（推断，可见代码未见） | 与 Koodo/Readest/Komga 的互通差距 | P2 |

**竞品也没做好的地方 / 差异化机会**
- 自托管阅读器的同步普遍「能同步但难诊断/冲突处理弱」；Koodo 后端多但协议复杂、冲突语义不清；Readest 文档与社区预期有落差；商业云虽顺滑但锁数据。ReadAny 可做**本地优先 + 自托管 + 可视同步日志 + 字段级合并 + 端到端可验证的冲突解决**，这是能建立信任的差异化。

### 7.5 建议改进方向与验收标准

1. **冲突处理升级 + 可观测**（P0/P1）：
   - 阅读进度/位置：按时间戳取新（可接受）；
   - 标注/笔记：按实体 ID 合并，同一实体字段级合并；正文冲突保留两份并标记「冲突副本」，绝不静默丢；
   - 同步页显示「上次同步时间/待上传/待下载/错误原因/重试」与可导出日志。
   - 验收：模拟双端并发改同一条笔记，合并后两份内容都可找回；断网重试不重复上传；同步日志可定位失败步骤。
2. **多设备模拟测试**（P1）：内存/本地 backend 模拟 3 设备、乱序、离线、删除复活（tombstone）场景。
   - 验收：≥20 个同步场景自动化通过，纳入 CI。
3. **同步范围与密钥管理清晰化**（P1）：明确哪些同步（进度/标注/文件/封面）、是否加密、密钥丢失后的恢复后果；若做加密先做「用户自行备份密钥」的确认流程。
4. **配置导入导出更可读**（P2）：保留 token 但界面展示摘要与到期提示，不把敏感配置放进日志。

### 7.6 值得读/学的方法与资料

- ReadAny `docs/sync-design.md`、`core/src/sync/{simple-sync.ts,sync-store.ts,webdav-client.ts}`；
- 学同步模式：tombstone/版本向量/CRDT 取舍（可读 Martin Kleppmann 的 local-first/CRDT 资料）；WebDAV RFC 4918、S3 签名与 R2 兼容差异；Tauri Rust axum 内嵌服务。

---

## 8. 部件 7：TTS 与听书

### 8.1 用户要完成什么

- 通勤/走路/做家务时「听书」，锁屏后台也能播；来电/切应用后能续播。
- 声音自然/可换音色/可调语速；中英文/多语言混读不出戏。
- 自动跨页/跨章继续，不丢位置；高亮跟随朗读；睡前定时关闭；耳机/蓝牙按键可控。
- 不想把整本书上传到未知云服务；可选系统离线语音。

### 8.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 语音来源 | 系统 TTS / 云 TTS（Edge/DashScope/小米等） / 自接 OpenAI 兼容语音 / 离线神经语音包 | 系统免费离线但音质一般、语言/音色少；云音质好但需网络/密钥/隐私；离线包体积大 | 默认系统 + 可选云 profile + 明确文本发送范围 | 首句延迟、断句自然度、离线可用率 |
| 文本处理 | 按页/按段落分块，清洗脚注/标点 | 分块小延迟低但衔接难；大块自然但首句慢 | 预取下一块 + 段落/句子分割，脚注跳过可配 | 跨块不重复/不漏句率 |
| 高亮同步 | 不跟随 / 句子级高亮 / 词级高亮（SSML mark） | 词级精准但引擎支持参差；句级简单 | 句级先做，SSML mark 引擎支持时词级 | 高亮偏移率、跨页高亮恢复 |
| 播放宿主 | Web Audio / 系统 TTS API / 原生后台播放器 | Web 简单但后台/锁屏弱；原生强但两端分叉 | 桌面系统/Web，移动原生 TrackPlayer | 后台 30 分钟稳定、锁屏控制 |
| 读-听对齐 | 无 / EPUB Media Overlays / 本地音频配对 | Media Overlays 标准但制作成本高；本地音频配对实用 | 支持 Media Overlays + 本地 MP3/M4A/M4B 配对（Readest 路线） | 对齐准确率、导入成功率 |
| 隐私与成本 | 全部云端 / 本地优先 + 云可选 | 云端有网络/费用/隐私；本地零成本 | 本地默认，云需显式配置并提示发送内容 | 用户知情率、云调用失败降级 |

### 8.3 竞品最佳实践

- **Readest：TTS + 有声书 + 读-听对齐最完整。**
  - 具体：TTS 支持多语言（甚至一本书内多语言）；**Read-Along Narration** 支持播放 EPUB 3 Media Overlays 并定时高亮，也支持把本地无 DRM 的 MP3/M4A/M4B 音频与可重排 EPUB 配对；支持有声书管理；README 提到「edge voices」「OpenAI-compatible voice service」等（来源：https://github.com/readest/readest ，官方 README，A）。
  - 可借鉴：Media Overlays + 本地音频配对把「TTS」升级为真正的听读一体；这是 ReadAny 目前没有的。
- **Koodo Reader**：50+ 插件含 TTS，支持自定义 AI 模型（来源：GitHub README，A）；生态灵活。
- **Thorium Reader**：支持 Media Overlays、Read Aloud、DAISY 与有声书（W3C/Readium Audiobooks）（来源：EDRLab 页面，A），标准合规最强。
- **Moon+ Reader**：Pro 支持摇一摇朗读、耳机与蓝牙按键控制（来源：moondownload.com，A），移动端听书操作细节好。
- **微信读书**：AI 朗读 + 真人讲书，移动听书体验成熟（来源：weread.qq.com、应用宝文章摘要，官方页面 A/第三方 C）。
- **Readwise Reader**：任意文章/PDF/电子书转音频，自然 AI 声音、可调速度、支持数十种语言、全平台（来源：readwise.io/read，官方，A）。

### 8.4 ReadAny 现状与差距

**已有（B）**
- core：`core/src/tts/types.ts` 引擎 `system | edge | dashscope | xiaomi | openai-compatible`（旧 `browser` 归一 `system`）、多 profile、`TTS_PROVIDER_DEFINITIONS` 与各引擎语音列表；`tts-players.ts` 五个 Player；`cloud-tts.ts`、`edge-tts.ts`（SSML/bookmark）、`text-utils.ts`（分块/脚注/清洗）、`playback-cursor.ts`、`respeak.ts`、`display.ts`、`voice-groups.ts`；
- 桌面 `app/src/lib/tts/tts-service.ts` 单例适配 + `system-voices.ts`；移动 `app-expo/src/stores/tts-store.ts`（约 678 行，react-native-track-player 后台播放）+ expo-speech，UI 有 TTSMiniPlayer/FloatingTTSBubble/TTSSleepTimerSheet/VoicePickerModal/TTSPage；
- 集成 foliate `packages/foliate-js/src/tts.js`；有设计/迁移文档 `docs/system-voice-design.md`、`docs/TTS_FOLIATE_NATIVE_MIGRATION.md`；相关单测覆盖较广（cloud-tts/playback-cursor/respeak/text-utils/tts-players/types/tts-store 等）。
- 注意：OpenAI-compatible 的 `chat/completions` 音频回传属于 TTS 能力，不是 AI 对话，纯阅读版应保留（B）。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 硬缺失 | 无 EPUB 3 Media Overlays / 本地音频配对 / 有声书（B，推断）；与 Readest/Thorium 有代差 | 听读一体场景缺失 | P1 |
| 设计问题 | 桌面单例播放器 + core player 与移动 TrackPlayer 包装分叉；无统一播放队列/状态协议（B） | 两端行为不一致、修 bug 双倍 | P1 |
| 半成品 | `docs/TTS_FOLIATE_NATIVE_MIGRATION.md` 表明 foliate 原生 TTS 迁移部分完成（需核实剩余项）；按可见代码未见离线语音包/云语音缓存（B，推断） | 弱网/离线体验差 | P1/P2 |
| 缺失/隐私 | 云 TTS 需用户配置 key，文本会发送第三方；按可见代码未见清晰的「哪些文本发给谁」提示与费用/额度说明（B，推断） | 隐私与成本困惑 | P1 |

**竞品也没做好的地方 / 差异化机会**
- 开源阅读器里「多引擎 TTS + 后台播放 + 断点续播 + 本地隐私」ReadAny 已做得不错；但「Media Overlays/本地音频配对」只有 Readest/Thorium 强。机会：**中文多音字/标点/轻声更自然的文本规范化 + 本地离线语音缓存 + 读-听高亮一致性**，可做中文听书差异化。

### 8.5 建议改进方向与验收标准

1. **统一播放队列协议**（P1）：core 定义 queue/segment/state/cursor 接口，桌面与移动只实现 audio backend；统一「上一句/下一句/跳章/语速/音色/定时」。
   - 验收：同一本书在桌面/移动的播放起止、续播 CFI、跨章逻辑一致；切后台 10 分钟回来位置不丢。
2. **Media Overlays + 本地音频配对**（P1/P2）：先支持读取 EPUB 3 SMIL Media Overlays 并高亮，再做本地音频与章节对齐的简单模式（至少整章音频）。
   - 验收：含 Media Overlays 的测试书播放高亮同步；本地音频按章节可播。
3. **文本处理质量**（P1）：脚注/注释/页码/URL 清洗可配置；中英文/数字/缩写断句规则；无重复/漏句测试集。
   - 验收：100 句测试集跨块不重复不漏句；脚注默认不朗读可开关。
4. **隐私与降级**（P1）：云 TTS 首次配置明确提示文本发送目标；失败自动降级系统 TTS 或暂停并提示。
   - 验收：断网时云 profile 自动提示并可选系统语音继续；隐私说明可查。

### 8.6 值得读/学的方法与资料

- ReadAny `core/src/tts/`、`app-expo/src/stores/tts-store.ts`、`docs/TTS_FOLIATE_NATIVE_MIGRATION.md`；
- foliate-js `tts.js`（返回 SSML，支持 `ssml:ph`/`ssml:alphabet`）；EPUB 3 Media Overlays 规范；Android/iOS 后台音频生命周期；react-native-track-player 文档。

---

## 9. 部件 8：统计、目标与徽章

### 9.1 用户要完成什么

- 想知道自己每天/每周/每年读了多少、读了什么、速度如何，但不被「打卡焦虑」绑架。
- 目标可自定义、可关闭、可清零；连续天数断了不羞辱用户。
- 统计要准（不把挂机时间算阅读）、跨设备一致、隐私可控。

### 9.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 数据来源 | 会话时长（前台/翻页/空闲检测） / 页数/字数估算 / 手动记 | 会话最真实但需防挂机；页数字数受排版影响；手动不可靠 | 会话 + 空闲检测 + 可调口径 | 与主观感受偏差、异常时长占比 |
| 激励方式 | 连续天数（streak） / 目标进度 / 徽章 / 社交排行 | streak 激励强但易焦虑；徽章轻；排行有压力 | 目标可关 + 温和徽章，默认无社交 | 次周回访、关闭率、负反馈 |
| 展示 | 数字列表 / 热力图 / 周报/年报 / 分享卡 | 视觉丰富但开发量大；分享有隐私 | 先准确数据+周/月报，再做分享卡 | 报告打开率、分享/导出使用 |
| 存储与同步 | 只本机 / 同步原始会话 / 同步汇总 | 原始会话语义清晰可重算；汇总小但难修正 | 同步原始 session，报告本地派生 | 跨端数字一致率 |
| 隐私 | 默认上云统计 / 本地计算 / 可清除 | 云统计可做排行但伤隐私；本地最稳 | 本地计算 + 可清除 + 不默认分享 | 数据可导出/删除验证 |

### 9.3 竞品最佳实践

- **Apple Books：克制而完整的习惯激励。**
  - 具体：记录每日阅读分钟数与每年读完的书籍/有声书数；默认每日 5 分钟、每年 3 本，可自定义；可设置连续阅读（streaks）； Coaching 通知可开关；可在设置里关闭 Reading Goals 或清除阅读数据；可选是否把 PDF 计入阅读目标（来源：https://support.apple.com/guide/iphone/set-reading-goals-iph6013e96f4/ios ，官方，A）。
  - 可借鉴：**默认值温和、可关闭、可清除、PDF 口径可选**——把控制权交给用户。
- **微信读书：强在统计维度与社交分享。**
  - 具体：阅读时长、天数、偏好深度分析、笔记统计，可生成分享图；官方 Skill 页面列出书架、阅读统计、笔记和划线（来源：https://weread.qq.com/r/weread-skills ，官方，A；分享图来自第三方文章摘要 C，需核实）。
  - 可借鉴：分享卡与周/年报告；但社交压力/排行不适合所有人，应可选。
- **Readest**：README 将「Advanced Reading Stats: Track reading time, pages read, and more」列为 Building（在建）而非已完成（来源：GitHub README，A）——说明连热门竞品也还在补统计。
- **Koodo Reader**：支持阅读统计（来源：GitHub README，A）；**Moon+ Reader**：显示阅读时间与每本书阅读速度（来源：moondownload.com，A）。

### 9.4 ReadAny 现状与差距

**已有（B）**
- `core/src/stats/` 非常完整且分层清晰：`reading-stats.ts`（`ReadingStatsService`）、`fact-builder`/`live-facts`/`live-reading-stats`、`report-builder`（day/week/month/year/lifetime + comparison + insights + share card model）、`reports-service`、`view-model-builder`、`goals-service`/`goals-store`、`streak-service`、`badges.ts`、`eta-service`、`period-utils`/`refresh-policy`/`schema`；有大量单测（badges/fact-builder/goals/live-facts/report-builder/reports-service/view-model-builder 等）。
- 桌面 `components/stats/*`、移动 `screens/stats/*`、`StatsScreen`、`BadgesScreen`、ProfileScreen 统计卡片/热力图；`docs/stats-design/*` 设计文档。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 质量 | 桌面与移动各自实现 view-model 呈现，重复；统计是否跨端同步/一致未验证（B，推断） | 同一账号两端数字可能不一致 | P2 |
| 半成品 | share card **model** 已存在，但按可见代码未见最终图片导出/分享成品（B，推断） | 已有模型未变现为用户价值 | P2 |
| 验证缺失 | 会话检测/时区/跨天/挂机边界的端到端测试与真实使用校准未见（B） | 统计不准会毁信任 | P1 |
| 设计问题 | 目标/徽章是否可完全关闭、提醒是否默认开启、清除数据入口是否清晰，需核对产品设计（B，推断） | 可能造成打卡焦虑/隐私疑虑 | P2 |

**竞品也没做好的地方 / 差异化机会**
- 开源阅读器的统计普遍基础（Koodo/Moon+ 简单，Readest 仍在建）；ReadAny 的 `stats` 分层和丰富度是现有宝藏，可做**离线隐私友好的年报 + 可导出的分享卡 + 可关目标**，但必须保证跨端一致与口径透明。

### 9.5 建议改进方向与验收标准

1. **口径与准确度基线**（P1）：明确「有效阅读会话」定义（翻页/滚动/可见时间/空闲阈值），写测试覆盖跨天/时区/挂机/前后台切换。
   - 验收：模拟 100 个边界会话与预期报表一致；手动改时区后报告按本地日正确归属；可导出原始 session 核对。
2. **跨端数字一致**（P2）：两端共用 core 的 report/view-model，避免重复实现；必要时以 core 输出快照对比。
   - 验收：同一份 session 数据在桌面/移动生成同一日/周/月报 JSON（除语言与格式）。
3. **温和激励**（P2）：目标/徽章/通知全部可关；清除阅读数据入口显眼；streak 断档不显示负面文案；分享卡默认不含书名单（可选）。
   - 验收：关闭后首页无相关指标/通知；清除后数据库无统计残留；分享卡可预览脱敏。
4. **分享卡导出**（P2）：把已有 share card model 渲染成图片（本地生成，不上传）。

### 9.6 值得读/学的方法与资料

- ReadAny `docs/stats-design/` 与 `core/src/stats/{fact-builder,report-builder,view-model-builder,period-utils}.ts`；Apple Books Reading Goals 帮助页；行为设计上读「习惯养成 vs 焦虑」相关讨论（如 streak 的负面影响），保持可选与温和。

---

## 10. 部件 9：隐私、离线与数据归属

### 10.1 用户要完成什么

- 不注册账号也能用；断网也能读、标注、听系统 TTS、看统计。
- 知道应用什么时候联网（更新/反馈/云 TTS/同步），能关闭或自选。
- 数据能导出带走（书库、笔记、配置、统计），删除要彻底。
- 打开来源不明的书不被脚本攻击；同步到第三方存储时知道传输是否加密。

### 10.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 账号体系 | 强制账号 / 无账号本地 / 可选账号 | 强制账号便于同步/社交但隐私差；无账号最自由 | 本地优先 + 无账号可用 + 可选同步 | 首启可不登录完成率 |
| 遥测/反馈 | 默认上报 / opt-in / 纯手动导出日志 | 默认上报可改进产品但需透明同意；手动最尊重 | 默认无遥测；反馈需用户主动 | 网络请求清单可审计 |
| 网络调用 | 更新检查 / 反馈 / 云 TTS / 同步 | 每项都可能泄露阅读行为（书单/文本） | 明示 + 可关闭 + 最小化数据 | 离线模式 0 非预期请求 |
| 数据可迁移 | 只本机数据库 / 完整导出/导入 / 开放格式 | 导出导入要维护格式兼容；开放格式最稳 | 提供 SQLite/JSON/Markdown/OPF 等导出，配置可迁移 | 导出后重装可完整恢复 |
| 安全 | 信任书内脚本 / CSP 禁脚本 / 沙箱 | 见第 3 章；渲染引擎官方明确警告 | 严格 CSP + 安全文档 | 脚本测试书不执行 |
| 同步加密 | 明文（依赖 HTTPS）/ 端到端 | E2E 安全但密钥恢复难、多端配对麻烦 | 至少 HTTPS；E2E 可选且明示恢复责任 | 无密钥明文泄露 |

### 10.3 竞品最佳实践

- **Koodo Reader**：明确「Privacy-first design: no tracking services, and no proactive uploading of your reading data or personal information」；同时提供超多同步后端由用户自选；支持库密码/PIN/Windows Hello/Touch ID（来源：GitHub README，A）。
- **Readwise Reader**：云托管/订阅制，但承诺完整数据导出：文档 CSV、订阅 OPML、上传文件 zip、高亮/标注 Markdown（来源：readwise.io/read，A）。可借鉴其「可带走」承诺。
- **Zotero**：开源、非营利、数据归用户；可选同步，可导出文献库；隐私政策透明（来源：zotero.org，A）。
- **Kavita / Komga**：自托管、隐私友好，数据在自己服务器；Kavita 支持用户权限/年龄分级，Komga 支持多用户（来源：kavitareader.com、komga.org，A）。
- **Calibre**：本地书库与内容服务器，用户控制数据（来源：calibre-ebook.com，A）。
- **Readest**：开源 AGPL、Tauri 本地应用，同时部分高级同步/云服务涉及付费与账号（README + 社区讨论，A/C）。
- **微信读书 / Kindle**：账号云生态便利但数据在厂商云（来源：weread.qq.com、Amazon 帮助页，A）。

### 10.4 ReadAny 现状与差距

**已有（B）**
- 本地优先：SQLite `readany.db` + 本地文件，无强制账号；同步支持用户自己的 WebDAV/S3/LAN；配置导入导出（base64 token）；反馈服务（本地日志、每日 3 次限制 → Cloudflare Worker → GitHub Issue）；更新检查 `core/src/update/update-checker.ts`（GitHub Releases latest，24h 节流，semver）。
- 代码审计方面：无遥测 SDK 迹象（按可见代码推断）；但反馈/更新/云 TTS 等外部调用需要清单化。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 缺失 | 按可见代码未见「网络调用/隐私仪表盘」与完整数据导出（书库+标注+配置+统计一键导出）；只有配置 token 与标注导出（B，推断） | 用户不确定数据在哪、能否带走 | P1 |
| 需核实 | 书内脚本安全依赖 WebView CSP 配置；foliate-js 官方明确警告无 CSP 危险，ReadAny 是否两端都配置需核实（A 上游 + B 待核实） | 打开恶意 EPUB 风险 | P0/P1 |
| 缺失 | 云 TTS 会把文本发第三方，按可见代码未见明确首次提示/发送范围说明（B，推断） | 阅读内容隐私风险 | P1 |
| 质量 | 旧文件/表残留（`vectors.db`、`chunks`）、过时文档含 AI/RAG 描述；反馈/更新外部服务默认行为需在隐私说明中写明（B） | 信任与合规风险 | P1/P2 |

**竞品也没做好的地方 / 差异化机会**
- 商业产品省心但锁云；开源自托管产品自由但配置/安全门槛高。ReadAny 可做「**离线默认、联网可审计、数据一键可带走、自托管可选**」的清晰承诺，并配一份「网络调用清单 + 数据导出/删除验证」，这在开源阅读器里是稀缺信任资产。

### 10.5 建议改进方向与验收标准

1. **网络调用清单与开关**（P1）：列出所有外部域名/用途（更新、反馈、云 TTS、WebDAV/S3/LAN、浏览器打开外链），提供可关闭入口与文档；离线模式验证无非预期请求。
   - 验收：抓包测试离线模式下除用户主动操作外无请求；文档与代码一致；关闭后功能降级明确。
2. **一键数据导出/导入与删除**（P1）：导出书库清单/元数据/高亮笔记/设置/统计（JSON 或 zip + Markdown），可选择性排除书籍文件；删除本地数据有二次确认与彻底清理验证。
   - 验收：导出后在干净环境可恢复书库元数据/笔记/设置/统计；删除后数据库与缓存无残留。
3. **安全基线**（P0）：两端 CSP 禁脚本测试 + 安全说明；外部打开链接确认用户意图；同步/云 TTS 的 TLS 与密钥存储说明。
4. **隐私说明更新**（P1）：把反馈（本地日志→Worker→GitHub Issue）、更新检查、云 TTS 文本发送讲清楚，并删除过时 AI/RAG 文档避免误导。

### 10.6 值得读/学的方法与资料

- ReadAny `core/src/services/platform.ts`、`core/src/feedback/feedback-service.ts`、`core/src/update/update-checker.ts`、`core/src/utils/config-transfer.ts`；
- foliate-js Security 章节（CSP）；OWASP 电子书/WebView 安全建议；Readwise 数据导出说明与 Koodo 隐私声明作为产品文案参考。

---

## 11. 部件 10：无障碍、国际化与中文排版

### 11.1 用户要完成什么

- 视障/低视力/阅读障碍/行动不便用户：读屏能用、键盘全操作、字体可放大、对比度足够、动效可减。
- 非英语用户：界面完整本地化、日期/数字格式正确、RTL/竖排可用；中文排版标点/断行/注音（拼音/注音符号）正确。
- 不同设备/字号下布局不崩、焦点不丢。

### 11.2 设计维度与取舍

| 设计维度 | 可选方案 | 代价 / 风险 | 适合场景 | 衡量指标 |
|---|---|---|---|---|
| 无障碍实现 | 仅系统默认 / 语义化+键盘+读屏标签+测试 | WebView 内内容无障碍传递到原生读屏较难；做需要投入 | 至少导航/设置/标注面板可读屏、阅读区键盘可操作 | 读屏走查通过项、键盘完成核心任务 |
| 排版本地化 | 只适配 LTR 横排 / 支持竖排/RTL/注音 | 竖排/RTL 需引擎/样式配合，测试量大 | 中文/日文用户优先竖排、注音；RTL 看定位 | 语言测试书通过率 |
| 设置适配 | 固定字号 / 跟随系统字号 + 可放大 | 跟随系统需处理边界；固定简单但 Accessibility 不友好 | 跟随系统字号 + 上限保护 + 大字号布局 | 200% 字号不截断 |
| 动效 | 默认动画 / 可关/减少动态 | 动效提升质感但可能引起眩晕 | 尊重系统 Reduce Motion | 设置生效验证 |
| i18n 管理 | 硬编码字符串 / 单语言 key 文件 / 多模块 key + lint | 多模块文件易残留/错键；lint 需建设 | key 命名规范 + 未用 key 检测 | 缺失 key 数、过时 key 数 |

### 11.3 竞品最佳实践

- **Thorium Reader：无障碍是产品核心而非补丁。**
  - 具体：为视障与阅读障碍者大量投入；支持屏幕阅读器 JAWS/NVDA（Windows）与 VoiceOver（Mac）；支持 DAISY 2.02/3；支持 EPUB 3 可访问性元数据；可调亮度/字体/字号/字距/行距/断词/分栏/夜间/棕褐色；支持 Media Overlays/Read Aloud；本地化多语言（来源：https://www.edrlab.org/software/thorium-reader/ ，官方，A）。
  - 可借鉴：把可访问性元数据、键盘焦点、读屏标签当验收标准写进产品。
- **Readest**：README 声明提供完整键盘导航，并支持 VoiceOver、TalkBack、NVDA、Orca 等屏幕阅读器；提供阅读尺、逐段阅读、速读等视觉与专注辅助（来源：GitHub README，A）。
- **Koodo Reader**：支持竖排布局、大量界面语言与多语言 README；PDF/TTS 等插件化（来源：GitHub README，A）。
- **Moon+ Reader**：46 种语言本地化，字号/行距/字距/护眼/亮度/滚动等对长时间阅读友好（来源：moondownload.com，A）。
- **微信读书**：中文排版与墨水屏版本打磨（来源：https://ink.qq.com/ 、weread.qq.com，官方，A/中）。

### 11.4 ReadAny 现状与差距

**已有（B）**
- 界面 7 种语言（en/zh/zh-TW/ja/ko/fr/es），i18n 在 `core/src/i18n/` 分 10 模块共 70 JSON；有 `core/src/reader/keyboard.ts`、移动音量键翻页、跟随系统字号设置（core `ReadSettings` 有 `followSystemFontScale`，移动副本缺，见第 4 章）；中文拼音注音链路 `app/src/lib/ruby/{pinyin-processor,dict-service,ruby-injector}`（支持部分模式，日文/注音 TODO，`dict-service-mobile.ts` 在移动端）；`core/src/reader/font-themes.ts` 只内置 `system`/`Literata`。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 缺失/未验证 | 按可见代码未见系统性无障碍实现与测试（读屏标签、焦点管理、键盘全流程、减少动态、对比度验收）（B，推断） | 视障/键盘用户可能无法完成核心任务；与 Thorium/Readest 差距大 | P1 |
| 半成品 | 中文注音仅拼音部分模式，日文/注音符号 TODO；未见竖排/RTL 的完整支持（B） | 中文/东亚特色能力未兑现 | P1/P2 |
| 质量 | i18n 残留大量 `ai_*`/`translation_*`/`skills_*`/`vm_*`/`vectorize` 未用 key；移动/桌面设置文案可能不同步（B） | 增加翻译成本与错键风险 | P2 |
| 质量 | 大字号/长语言下的布局溢出缺少自动化检查（B，推断） | 无障碍与本地化回归 | P2 |

**竞品也没做好的地方 / 差异化机会**
- 大多数开源中文阅读器（含 Koodo/ReadAny）在系统级无障碍与中文竖排/注音上都不深；Thorium 强无障碍但对中文特色弱。ReadAny 若做出「无障碍基础达标 + 中文竖排/拼音/注音完善」，能形成文化与包容性差异。

### 11.5 建议改进方向与验收标准

1. **无障碍基线清单**（P1）：核心任务（打开书、翻页、目录跳转、搜索、高亮/笔记、设置、TTS）键盘全可达；按钮/输入有可读屏名称；焦点可见且不跳；支持系统 Reduce Motion；颜色对比达 WCAG AA。
   - 验收：桌面键盘不碰鼠标完成 8 项核心任务；移动端 VoiceOver/TalkBack 走查清单通过；用 axe/自动化 + 人工走查记录。
2. **中文排版增强**（P1/P2）：拼音注音完善（多音字/标点/轻配），补注音符号；支持竖排的引擎/样式验证或明确限制；中文标点避头尾/行首行尾规则。
   - 验收：指定 20 页中文测试书（多音字/英数混排/标点）注音正确率 ≥ 95%；竖排测试书可读（若做）；无布局崩坏。
3. **大字号与本地化布局测试**（P2）：200% 字号、德/法/俄长文案下关键页面不截断不重叠。
4. **i18n 清理与 lint**（P2）：按引用计数删除未用 key，CI 检查缺失/重复/未用 key。

### 11.6 值得读/学的方法与资料

- ReadAny `core/src/i18n/`、`app/src/lib/ruby/`、`core/src/reader/keyboard.ts`；WCAG 2.2、WAI-ARIA Authoring Practices、Apple/Android 无障碍指南；W3C 中文排版需求（CLREQ）与 EPUB 3 可访问性规范；Thorium 的无障碍设计资料（EDRLab）。

---

## 12. 部件 11 & 12：跨端外壳、扩展性与工程可信度

> 这两部分不是读者直接看见的「功能」，但决定了阅读器是否可靠、可维护、可折腾。

### 12.1 用户任务与设计取舍

- 用户任务：在 Windows/macOS/Linux/Android/iOS 都能装、能读同一本书、体验一致；更新不丢数据；出问题能装回旧版/反馈；高级用户可用 CLI/脚本自动化。
- 设计取舍：

| 维度 | 方案 A | 方案 B | 取舍 |
|---|---|---|---|
| 桌面壳 | Tauri（小、快、Rust） | Electron（生态成熟、体积大） | Tauri 省资源但插件/WebView 兼容需维护 |
| 移动壳 | 原生/RN + WebView 渲染 | 完全原生 | WebView 复用内核快但桥接复杂、无障碍/后台需原生能力 |
| 共享逻辑 | core 统一状态/DB/算法 | 各端各自实现 | 统一少 bug 但要处理平台差异；分叉快但漂移 |
| 扩展方式 | 内置功能 / 插件 / CLI+API/协议 | 插件自由但安全/维护成本；CLI 适合技术用户 | 先稳定核心 + 有限开放；避免无边界 AI 功能 |
| 质量门禁 | 手动测试 / CI 自动 + E2E | CI 前期投入高但长期省 | 阅读器交互复杂，至少核心单测 + 构建/类型检查 CI |

### 12.2 竞品最佳实践

- **Koodo Reader**：内置 50+ 翻译/词典/TTS 插件并支持自定义插件；浏览器扩展；Docker 部署；库快照/版本控制；多语言社区翻译流程（来源：GitHub README，A）。可借鉴「插件协议 + 社区翻译」。
- **Readest**：open source AGPL、Tauri v2 跨 6 平台（含 Web）；仓库有架构/代码布局/测试文档；社区 Discord/Reddit 活跃（来源：GitHub README，A）。
- **Zotero**：开源 + 插件生态 + 引文样式（9000+）+ 非营利治理（来源：zotero.org，A）。
- **Calibre**：插件生态 + 内容服务器 + 无障碍改进（来源：calibre 官网/What's New，A）。
- **Kavita**：REST API + OPDS + 用户权限，方便第三方客户端（来源：kavatareader.com，A）；**Readwise Reader**：公开 API + MCP server + CLI（来源：readwise.io/read，A）。
- **ReadAny 自身差异点**：`core/src/epub/` 可写回 EPUB、草稿/历史/diff/undo + CLI（inspect/draft create/chapter read patch/metadata patch/toc rebuild/validate/export 等）在开源阅读器中很少见（B，代码可见）。

### 12.3 ReadAny 现状与差距

**已有（B，实测）**
- Monorepo：`packages/core`、`app`（Tauri 2 + Vite + React 19）、`app-expo`（Expo/RN）、`foliate-js`、`cli`、`feedback-worker`、`website`；桌面 Rust 约 2063 行（`lib.rs` 注册 db/storage/sync/`readany_cli`，`readany_cli.rs` 约 1504 行桥接 CLI actions）；移动端页面/原生播放器/本地文件服务器；CLI 功能丰富（books/chapters/bookmarks/notes/highlights/knowledge/context/audit/tools/mcp/agent/skill/install/repair/uninstall/doctor/epub/notes export/knowledge export）。
- 验证基线（已实测）：core test 54 文件/376 tests 通过；`pnpm --filter app build` 通过；`pnpm --filter @readany/cli build` 通过；`pnpm --filter @readany/app-expo exec tsc --noEmit` 通过（本地提交后）；CLI check 失败 `TS2322 "rag.search"`；CLI test 3 文件失败/63 failed、69 passed（典型 `SqliteError: no such table: chunks`）；Biome 基线 974 errors/195 warnings；GitHub workflows 有 release/website/worker/homebrew/sync-cnb 等，但**无 PR/push 自动测试 CI**。

**差距**

| 类型 | 具体差距（证据） | 影响 | 优先级 |
|---|---|---|---|
| 硬缺失/断链 | CLI 因 RAG 清理残留不通过 check/test：`profiles.ts:27`/`tool-registry.ts:374`/`mcp.ts:433` 含 `rag.search`，`commands.ts`、`skill.ts`、验收脚本、`mcp.test.ts` 仍引 `chunks`/RAG；`docs/readany-cli/README.md` 过时（B，实测） | 工程红灯；外部接口/文档误导 | P0 |
| 硬缺失 | 无 PR/push 自动测试 CI；`app`/`app-expo` 无单元测试；无 UI/E2E 自动化；lint 基线噪声大无法当门禁（B） | 回归靠人肉，移动端刚出现清理后构建坏掉的情况 | P0 |
| 设计问题 | 桌面/移动重复大量逻辑（library-store/settings-store/渲染模板/统计 view-model）；三处 schema 漂移（core `db-core.ts`、`app/src/lib/db` 仅到 v4 且含 chunks、Rust `schema.rs` 含 chunks/旧字段）（B） | 跨端 bug 与迁移风险，改一处漏一处 | P1 |
| 质量 | 过时文档/死资源：`CODE_WIKI.md` 提 chunks/skills/AI、`docs/skills-design.md` 为已删 AI skill 设计、`Cargo.toml` description 旧 AI、`skills-lock.json`、未引用 `assets/ai-chat-*.png`、桌面 `AskAIDialog.tsx`、移动 Onboarding/About AI 文案、i18n 残留（B） | 新读者/贡献者被误导，包体/搜索噪声 | P1/P2 |
| 产品决策 | CLI 的 MCP/skill/agent/外部 AI 接口是否保留在「纯阅读版」未定；`readany_cli.rs` 与 TS CLI 职责边界未文档化（B） | 方向不清导致半成品长期存在 | P0 拍板 |

**竞品也没做好的地方 / 差异化机会**
- 开源阅读器普遍缺 CI 门禁/无障碍测试，Koodo 有 Playwright/Vitest 配置但仍偏重；ReadAny 若能建立「核心单测 + 跨端契约 + 构建/类型 CI + 可写回 EPUB 的安全自动化」会脱颖而出；但先把现有红灯修绿，别在断链上继续加功能。

### 12.4 建议改进方向与验收标准

1. **建立最小 CI 门禁**（P0）：PR/push 触发 `pnpm install --frozen-lockfile` + core test + app build + app-expo tsc + cli build（cli test 修绿后纳入）；lint 改为增量或先只对改动文件；禁止未通过合并（至少在文档中明确）。
   - 验收：新 PR 自动跑上述项；一次故意引入类型错误能被拦下；CI 时间控制在可接受范围（如 <15 分钟）。
2. **CLI 收尾并定方向**（P0）：若保留 MCP/skill，就删除所有 RAG/chunks 残留、更新 README 与验收脚本、修绿测试；若移除，就同步删命令/权限/测试/文档。单独提交，便于回滚。
   - 验收：`cli check/test/build` 全绿；文档命令与实际一致；无 `rag.search`/`chunks` 残留（除非明确标记历史）。
3. **统一 schema 与共享逻辑**（P1）：以 core 为单一 schema 源，迁移文件只保留一套；移动设置/书库尽量复用 core；Rust `schema.rs` 初始化不再建废弃表。
   - 验收：三处 schema 一致；旧库升级测试通过；无 `chunks`/`vectors.db` 残留引用。
4. **清理死代码与文档**（P1/P2）：按清单删除死文件/旧 key/过时文档/未引用素材，保留设计文档但标注状态（已实现/未实现）。
5. **工程文档化**（P2）：写清 `readany_cli.rs` 与 TS CLI 的分工；为 `core/src/epub/` 写贡献者入门与安全说明。

### 12.5 值得读/学的方法与资料

- ReadAny `packages/cli/src/{commands.ts,mcp.ts,tool-registry.ts,profiles.ts}`、`app/src-tauri/src/readany_cli.rs`、`.github/workflows/`；
- 学测试策略：Readest 仓库 `docs/testing.md` 与 Koodo 的 `vitest.config.ts`/`playwright.config.ts`；Tauri 2 的 CI/签名/更新器文档；GitHub Actions 缓存与矩阵策略。

---

## 13. 跨部件体验对比：谁最强、ReadAny 排在哪

| 体验 / 任务 | 最强参考（具体原因） | ReadAny 现状 | 性质判断 |
|---|---|---|---|
| 格式与导入广度 | Koodo（极多格式+云盘/OPDS/浏览器扩展/OCR） | 名单多但转换计划未实现，无 OPDS/剪藏 | 硬缺失+半成品 |
| 打开与渲染稳定 | Thorium（EPUB3/FXL/DAISY/音频/LCP 标准最全）、Readest（foliate 现代化+分屏/代码高亮） | 有 foliate fork，双端宿主分叉，安全/无障碍待验证 | 设计问题 |
| 排版与长时间舒适 | Moon+（移动细控）、Readest（沉浸辅助）、Apple Books（克制默认） | 设置较全但双端默认漂移、字体主题少 | 设计问题 |
| 标注与回顾 | Readwise（Daily Review/富内容标注/API）、Zotero（学术引用/批注模式） | 高亮/笔记/书签/导出齐，但无复习闭环、学术弱 | 硬缺失（机会） |
| 搜索与查词 | Readest（书内+书架+离线词典）、Kavita/Komga（全库索引）、Readwise（离线快搜） | 书内搜索慢、无跨书索引 UI、无查词 | 硬缺失 |
| 多端同步 | Koodo（后端最多+快照）、Apple/微信（账号云顺滑） | 自托管 WebDAV/S3/LAN 强，但 LWW 冲突/诊断弱 | 半成品（可差异化） |
| TTS/听书 | Readest（Media Overlays+本地音频）、Thorium（标准）、Moon+（移动手势） | 多引擎/后台/续播强，缺读-听对齐/有声书 | 半成品 |
| 统计与目标 | 微信读书（维度+分享）、Apple Books（温和目标） | core 统计分层强且有测试，呈现重复/校准待证 | ReadAny 较强项 |
| 隐私与自托管 | Koodo（无追踪+自选后端）、Zotero（开源非营利）、Kavita/Komga（自托管） | 本地优先/无账号/自托管同步，但缺网络清单/一键导出/加密 | 较强项+可补 |
| 无障碍/国际化 | Thorium（无障碍标杆）、Readest（键盘+读屏+专注辅助） | 7 语言+拼音注音部分，缺系统无障碍验证 | 硬缺失（基础） |
| 中文特色 | 微信读书/中文 App 排版打磨（闭源） | 拼音注音是亮点但未完成；无竖排完整支持 | 半成品（机会） |
| 扩展与可折腾 | Koodo（插件+扩展）、Calibre（转换+插件）、ReadWrite API/CLI | 可写回 EPUB + CLI/MCP 独特，但 CLI 红灯、无 CI | 半成品（先修绿） |

---

## 14. 按影响力 × 成本排序的行动清单（Top 10）

> 排序原则：先修「会让车坏在路上」的（数据丢失/红灯/构建失败），再做「读者每天感知」的（排版/搜索/标注闭环），最后做体验增强。成本为粗略工程判断（人日级别，仅供参考）。

| 顺序 | 行动 | 影响 | 成本 | 对应部件 | 关键验收 |
|---|---|---|---|---|---|
| 1 | **修绿 CLI 残留并确定去留**：删/隔离 `rag.search` 与 `chunks` 测试，更新 CLI README/脚本，决定是否保留 MCP/skill | 高（工程可信度+新用户第一印象） | 低（1–3 天） | 12/5 | `cli check/test/build` 全绿；无过时 RAG 文档 |
| 2 | **最小 CI 门禁**：core test + app build + app-expo tsc + cli build/test（修绿后）+ 增量 lint | 高（防止再次「清理后构建坏」） | 低（0.5–2 天） | 12 | PR 自动拦截类型/构建错误；<15 分钟 |
| 3 | **统一设置源与 schema**：移动用 core settings 或共享 schema；合并三处 DB schema，删废弃 `chunks`/`vectors.db` 引用 | 高（跨端一致性/迁移安全） | 中（3–7 天） | 3/12 | 两端默认值一致；旧库升级测试通过 |
| 4 | **标注定位与导出可靠性 + 本地每日回顾**：CFI+文本校验、去重增量导出、离线间隔重复回顾 | 高（标注真正产生价值，差异化） | 中（5–10 天） | 4 | 50 条标注跨端/改字号 0 错位；导出不重复；回顾离线可用 |
| 5 | **书内/跨书搜索与离线查词**：书内搜索增量/防抖/取消；可选 SQLite FTS 索引笔记/高亮/全文；接入离线词典包 | 高（「找不到」是高频痛点） | 中高（5–10 天） | 5 | 50 万字搜索首屏 <500ms；10 万条标注查询 <300ms；离线查词可用 |
| 6 | **同步冲突升级与可观测**：字段级合并/冲突副本、同步状态页与日志、20 场景多设备模拟测试 | 高（数据不丢是信任底线） | 中高（7–14 天） | 6 | 并发改同笔记两份都可找回；20 场景测试通过 |
| 7 | **安全与隐私基线**：两端 CSP 禁脚本测试、网络调用清单/开关、一键数据导出/删除、云 TTS 提示 | 高（安全/隐私） | 低中（2–5 天） | 2/9 | 脚本测试书不执行；离线抓包无多余请求；导出可恢复 |
| 8 | **渲染桥接契约化与模板拆分**：共享协议类型、契约测试、拆 `reader.template.html` 业务 | 中高（移动端核心稳定性） | 中高（7–14 天） | 2 | 80% 桥接命令有契约测试；模板模块化 |
| 9 | **中文排版/注音与无障碍基线**：拼音完善、注音符号、竖排评估；键盘全流程/读屏标签/WCAG AA/减少动态 | 中高（差异化+合规） | 中（5–10 天） | 10 | 20 页中文测试正确率 ≥95%；键盘完成 8 项任务；无障碍走查通过 |
| 10 | **TTS 读-听对齐与统一队列**：Media Overlays/本地音频配对、统一 queue/state/cursor、脚注清洗测试集 | 中（听书体验升级） | 中高（7–14 天） | 7 | 含 Media Overlays 测试书高亮同步；后台 10 分钟续播位置不丢 |

**不推荐现在做的**（除非用户明确要求）：自研新渲染引擎、全套云账号体系、社交/排行、重做 AI 功能——会分散修基础与体验闭环的资源。

---

## 15. 6 个需要用户拍板的开放问题

1. **CLI / MCP / skill / agent 的定位**：纯阅读版是否保留面向外部 agent 的接口与可写回 EPUB 能力？保留就修绿并更新文档；移除就同步删命令、权限、测试与旧文档。这直接决定第 12/5 章的清理方案。
2. **格式转换投入边界**：`EPUB_CONVERSION_PLAN.md` 的 DOCX/Markdown/HTML/MOBI/FB2/CBZ 转换要继续做吗？还是明确主格式（EPUB/PDF/TXT）+ 少量转换，避免「宣称支持但不可用」？
3. **跨书检索的边界**：是否需要本地跨书全文索引（含书籍全文，而不只是笔记/高亮）？这涉及索引存储、同步与隐私说明；建议至少先做「笔记/高亮索引 + 可选全文索引」。
4. **TTS 的范围与隐私**：保留哪些云引擎（Edge/DashScope/小米/OpenAI 兼容）？是否要做 Media Overlays/本地音频配对/离线语音包？云 TTS 的文本发送提示与费用责任怎么呈现？
5. **同步的承诺级别**：是否接受当前 LWW 简单同步，还是投入字段级合并/版本向量/端到端加密？移动端 LAN 能力（Expo Go 限制）是否作为正式支持范围？
6. **体验优先级**：无障碍、中文竖排/注音、无障碍/大字号、移动端与桌面一致性，哪一项作为下一版本的「主打」？是否引入插件机制，还是保持核心精简 + CLI/API 扩展？

---

## 附录 A：证据来源与可信度

**ReadAny 代码证据（B）**
- 仓库 `h1s97x/ReadAny`，快照 `origin/main` = `1b690c9c`（v1.3.5）+ 本地 `fix/pure-reading-cleanup` = `f3e8939d`（含 `12dacade`）。本地分支未推送；仅能依据 GitHub 可见内容与本地克隆，用户本地未推送改动不可见。
- 已实测：core test 54 文件/376 tests 通过；app build 通过；cli build 通过；app-expo `tsc --noEmit` 通过（清理提交后）；cli check 失败 `TS2322 "rag.search"`；cli test 3 文件失败/63 failed（`no such table: chunks` 等）；Biome 974 errors/195 warnings；无 PR 自动测试 CI。
- 关键代码路径见各章；`docs/readany-bicycle-manual.md`（旧版代码导览，可作索引）。

**竞品来源（均为 2026-12-16 查阅）**

| 产品 | 来源 URL | 可信度 | 用于 |
|---|---|---|---|
| Readest | https://github.com/readest/readest | 高（官方仓库 README） | 格式/搜索/标注/并行/词典/TTS/Media Overlays/同步/无障碍/计划 |
| Readest 社区 | https://www.reddit.com/r/ereader/comments/1i1b56d/readest_a_modern_ebook_reader_application_with/ | 中（社区讨论摘要，需实测） | 本地文件不同步的预期落差 |
| Koodo Reader | https://github.com/koodo-reader/koodo-reader ；https://koodoreader.com/en/roadmap | 高（官方仓库/站点） | 格式/同步后端/导入/导出/插件/TTS/隐私/OCR/统计 |
| Foliate / foliate-js | https://github.com/johnfactotum/foliate-js ；https://johnfactotum.github.io/foliate/ ；https://github.com/johnfactotum/foliate/blob/gtk4/docs/faq.md | 高（官方） | 模块接口/分页/搜索/词典/TTS/安全/OPDS |
| Thorium Reader | https://www.edrlab.org/software/thorium-reader/ ；https://blog.thoriumreader.com/desktop-3-5-0/ | 高（官方） | 格式/无障碍/OPDS/朗读/标注/LCP/可访问性 |
| Readium | https://readium.org/kotlin-toolkit/ ；https://github.com/readium | 高（官方） | 工具包/Decoration API/TTS/Media Overlays |
| Calibre | https://calibre-ebook.com/ ；https://calibre-ebook.com/whats-new ；https://manual.calibre-ebook.com/server.html | 高（官方） | 书库/转换/元数据/内容服务器/插件/无障碍 |
| Readwise Reader | https://readwise.io/read | 高（官方页面，部分为营销表述） | 内容类型/标注/键盘/Ghostreader/全文搜索/TTS/复习/导出/API/MCP/CLI |
| Zotero | https://www.zotero.org/ ；https://www.zotero.org/support/pdf_reader | 高（官方） | 批注模式/笔记/引用/同步/协作/隐私 |
| Kavita | https://www.kavitareader.com/ | 高（官方） | 自托管/阅读器/元数据/标注/全文搜索/OPDS/用户权限 |
| Komga | https://komga.org/docs/guides/opds/ ；https://komga.org/docs/category/readers | 高（官方文档） | OPDS v1/v2/OpenSearch/进度/全文搜索/KOReader |
| Moon+ Reader | https://www.moondownload.com/ | 高（官方，功能为产品自述） | 格式/手势/自动滚动/主题/TTS/同步/统计 |
| Apple Books | https://support.apple.com/guide/iphone/set-reading-goals-iph6013e96f4/ios ；iCloud 同步支持页检索摘要 | 高（Apple 官方帮助） | 阅读目标/通知/数据清除/同步 |
| Kindle | https://www.amazon.com/b?ie=UTF8&node=17717476011 ；https://www.amazon.com/gp/help/customer/display.html?nodeId=GGFEXXS8Z7DPJSTN ；https://www.amazon.com/Kindle-App-Updates/b?ie=UTF8&node=11627044011 | 高（Amazon 官方页面/帮助） | X-Ray/Word Wise/字典/Wikipedia/Whispersync/标注 |
| 微信读书 | https://weread.qq.com/ ；https://weread.qq.com/r/weread-skills ；https://ink.qq.com/ | 高（官方页面）/ 中（第三方功能描述） | 书架/同步/统计/笔记/听书/墨水屏/AI |
| SumatraPDF / Okular / PDF Expert | 未在本次逐项抓取官方页；文中仅少量通用描述 | 中（公开常识，未核实） | 未做关键结论依据 |

> 说明：以上竞品功能以官方页面/README 为准；官方宣传不等于实际无 bug，关键改进落地前建议安装实测。未在本次核实的第三方评价/细节均不作为硬结论。

---

## 附录 B：给不同读者的学习路线

- **产品/设计读者**：读第 0–1 章 → 第 5/4/6/9 章 → 第 14 章清单；重点体会「用户任务 → 取舍 → 指标」的写法。
- **ReadAny 贡献者**：先读第 1.1 章地图与各章「ReadAny 现状」表 → 选第 14 章 Top 10 中一个低风险项 → 对照对应代码路径动手；改前先跑 core test/app build/app-expo tsc。
- **想学阅读器实现**：先读 foliate-js README 与 `paginator.js`/`epubcfi.js`/`overlayer.js`，再读 ReadAny `ReaderView.tsx`/`use-reader-bridge.ts`；同步读 `simple-sync.ts` 与 SQLite FTS5；无障碍读 WCAG 2.2 与 Thorium 资料。
- **想找差异化方向**：看每章末尾「竞品也没做好的地方 / 差异化机会」：本地隐私+自托管同步、离线标注复习闭环、中文排版/注音、可写回 EPUB/自动化，是最具体的四个方向。
