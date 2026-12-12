---
source_language: zh-CN
translation_status: source
---

[English](WORKFLOW.md)

# 开发、验收与发布

当前开发树已整合 v0.7 的既有开发切片：GUI／CLI 双入口、碎片与提醒消费者、界面语言及平台宿主基础，并统一保存／原操作交付和 Draft 基线恢复。合并开发切片的验证范围按 WORKFLOW 记录，不代表整版 v0.7 完成。Windows 原生窗口与安装交付、完整 Linux／Android／Apple 产品、真实 IME／辅助技术及性能／识别平台矩阵仍按 ROADMAP 独立验收；0.6.3 原有未验项保留。

## 当前阶段

固定旧基线已接受；本轮有界修订及实测边界见 [REVIEW](design/REVIEW.zh-CN.md) §8。当前 **0.6.0 Windows／NTFS 既定范围已完成**，本地、[受控 Server / WebUI](SERVER.zh-CN.md) 与 v0.6 同步在同一最终优化程序通过完整 HTTP、受影响浏览器及真实 NAS HTTPS 验收；尚未正式发布。使用与限制见 [MVP](MVP.zh-CN.md)，后续范围见[路线图](ROADMAP.zh-CN.md)。真实 OS IME、完整辅助技术和断电验收仍未完成；v0.7 多端及整体验收与下述隔离执行路径属于后续工作，不是已实现的产品能力。旧原型依赖问题留在归档，不使新的纯设计检查依赖旧 UI 或 npm 审计。

## 日常检查

既有 `0.6.2` 已完成 初始 Windows 本地／自托管资料导入与识别范围，提供经完整检查、实际浏览器及真实 Word 链路核验的本地交付候选。0.6.1 本轮本地交付已保留；最终候选真实 OS IME 与原撤销异常仍有原证据限制，不能因后续版本而改写。新增识别须在同一优化产物验证原件、离线模型、质量、部分范围、字段映射、Core 操作及权限／同步／撤权。模拟输入、参照软件或组件通过不代替实际产品链。具体支持与未完成项见 MVP。

0.6.3 的导航／普通写作、属性／多 Query 组织与普通根笔记预设切片沿用同一产品入口与唯一候选记录。实际客户端必须验证返回草稿／选区／Undo、取消与过期地图、权限撤销清除；最近访问／导航轨迹和保留编辑器是页面内个人状态，不成为作者内容或新权限。原 0.6.1 IME／撤销证据限制继续保留。

此前 `0.6.3-rc.4` 候选保留前三阶段能力，新增多级标签的 Core／Query／独立授权／同步及 Native 消费者、二维关系图谱、只读标题结构、作者同级顺序和按需媒体缩略图。整版验收仍在进行；各旧候选及新增定向检查的通过记录不自动升级为本次最终候选通过，具体支持与原限制见 MVP。优先在本地运行产品入口，云端 CI 并行复核干净环境；本地开发及安全整理不统一等待云端，但合并仍须核实际提交 CI 和用户授权。沿同一候选记录汇总 TAG01–10／UX01–12、真实客户端、受影响 Office／权限／同步／恢复和产物对应，不另建完成事实库。最终候选真实 IME 与 K 候选原撤销异常仍待人工复验；固定参照插件的部分旧实测不替代整版同任务对照。

属性／Query 切片验证预设取消／原操作恢复／不重置、多个出现项独立状态、精确重排／移除及单步撤销、typed 错误输入保留、共享调用 current／pinned、直接字段独立写权与撤权，以及普通根笔记同步双程序往返。`scripts/test_query_organization.py` 接入原完整检查入口；浏览器脚本 `scripts/test_query_organization_browser.mjs` 显式接收同一候选程序和自有证据目录。源码冻结后复用同一优化程序完成 HTTP、实际浏览器及打包核对。

在 Windows 运行 `python scripts/benchmark_query_http.py 候选CLI 新证据目录 --notes 1000 --samples 20`，可测量本地筛选、排序和分组。基准通过 Core 导入合成原生包，核对结果覆盖及计数，并记录程序摘要、各新服务进程的首次请求、后续请求 p50/p95 和服务进程峰值工作集。操作系统文件缓存可能已预热。证据目录放在源码树之外。当前清单中笔记和所在文件夹分别占用条目，此基准允许最多 2,000 篇笔记。

查询数组展开的定向分配基准使用 `cargo test --locked -p weftext-data --test query_expansion query_expansion_allocations -- --ignored --nocapture`。在基线和候选上用相同测试源码和 Rust 配置运行。基准分别走普通查询与高级查询，在 1,000 个别名、256 KiB 正文和一行预算下，统计执行线程请求的累计分配字节。进程峰值工作集另由 HTTP 基准记录。

2026-12-03 的 Chromium 158 对照以 `79e7143` 为基线，使用 `13038ef` 的本地和 Hosted 生产前端。两入口均冷缓存加载同一批合成业务响应，首组 JS 请求各 6 个，解码 JS 各减少 439,442 字节，受控服务的 gzip 传输各减少约 87 kB。同一对照逐条核对两套字典，并在两入口实际切语言和打开识别面板。结果度量前端资源加载；原生冷启动耗时另行验收。

2026-12-03，同一托管 Windows Server 2022 任务按顺序构建并运行了 `7257876` 与 `d12960e` 的生产 CLI。驱动核对了源码及二进制身份。读取字节取自 CLI 进程的 `GetProcessIoCounters`，包含 HTTP 等进程 I/O，子进程另计。两端均核对搜索行唯一且续页前进、预览包含修改后的引用源，以及同步待接收内容、重启、准确分支头和另一份作者文件保全。

| 合成任务 | 基线 → 候选耗时 | 基线 → 候选 CLI 读取字节 |
| --- | ---: | ---: |
| 搜索 96 篇各 24 KiB 的笔记，两端均完整 | 1,048 → 530 ms | 21,588,476 → 2,634,045 |
| 搜索 96 篇各 224 KiB 的笔记，73 → 96 条命中 | 3,581 → 3,938 ms | 111,254,353 → 22,295,355 |
| 24 KiB 夹具热预览，6 次中位数 | 490 → 407 ms | 12,028,384 → 9,622,158 |
| 224 KiB 夹具热预览，6 次中位数 | 1,439 → 1,377 ms | 99,837,983 → 77,742,493 |
| 同步 blob 上传末块，4 次中位数 | 42.9 → 18.4 ms | 8,197,111 → 262 |
| 同步 manifest 上传末块，4 次中位数 | 39.9 → 20.5 ms | 7,900,239 → 28,998 |

大正文搜索只在候选端跑全，两侧耗时对应的工作量不同。对照只执行一组，顺序固定。原生冷启动、物理磁盘 I/O 和内存峰值另行验收。[Windows 性能对照](https://github.com/ZHYX91/weftext/actions/runs/46980772661)

纯文档改动运行 `python scripts/check.py`。涉及 schema、类型/时间算法或模型时运行 `python scripts/check.py --models`。实现切片增加自己的格式、静态分析和必要测试；跨平台、文件故障、权限、编辑和 Office 输出按真实影响选场景。失败记录实际原因；不通过删断言或改期望掩盖问题。

`python scripts/mvp.py check` 运行全部检查，也可用重复的 `--group` 选择 `source`、`scripts`、`frontend`、`browser`、`cli`、`rust`、`http`。分组不推断改动影响，也不授予未运行组通过。`source` 不要求 Cargo 或 Node；`scripts` 运行脚本合同；`frontend` 安装锁定依赖、测试并构建；`browser` 用已安装的 Chrome／Chromium 运行明确登记的开发前端回归，无需构建 Rust 程序。后三组消费同批冻结产品角色。默认完整入口包括 `browser`，保留原 CLI 在较长 Rust 检查之前的次序，以及全部 HTTP 脚本。识别面板的常规浏览器场景验证当前接口契约、撤权和原结果显示，使用受控业务响应。识别运行时与真实产物由对应产品场景验收。真实容量测试集中于 `reminder_device_state::integration_tests::capacity`，仍由完整 Rust 组逐项执行；64／65 成员、1024／1025 输入、合法 ledger 容量和真实 5 秒 permit 均不缩减。

Frontend CI 执行 `python scripts/mvp.py check --group frontend --group browser`，共用一次依赖安装。浏览器组覆盖链接诊断与文档导航迟到、标题组合输入、源码组合输入收尾与撤销／重做、当前选区插入、完整字符跳转、表格边界与工作面板焦点、窄窗布局、源码搜索、Query 参数与同票据取消、组件语言切换。它们注入 Core 夹具，不能证明安装版、真实系统 IME、辅助技术或原生桌面验收。需要明确选择已安装浏览器时，设置 `WEFTEXT_BROWSER_EXECUTABLE`；浏览器模块始终从 `app` 锁定的公开 `playwright-core` 开发依赖加载。`WEFTEXT_BROWSER_REPORT` 可指定源码树外的新绝对证据目录，默认使用独立临时目录。每个脚本的原始 stdout、stderr 和退出事实都保存在同一报告根，失败停止后续脚本并保留原输出；CI 在失败时上传该目录。入口拒绝覆盖已有目录，不下载浏览器。Windows `package` 只运行 `PACKAGE_CHECK_GROUPS` 定义的交付检查，避免重复执行这组开发浏览器夹具；它仍须完成同批 GUI／CLI 的全部交付检查和后续原生验收。

浏览器脚本统一登记在 `scripts/browser_checks.py`。常规门禁按登记次序运行；定向脚本的登记项列出所需前端或 CLI、参数、环境变量及报告目录。新增或改名的浏览器脚本须同步登记，CI 也从这份清单选择受影响的常规检查。前端单元测试递归发现 `app/src` 下的 `*.test.ts`。

托管 HTTP 和浏览器验收共用服务夹具。提供 CLI 绝对路径和本次独占的证据目录后，夹具建立合成库，使用启动回执中的身份关闭服务。需要跨阶段重启的浏览器场景从同一证据目录恢复原库和配置。

前端普通 JSON 与二进制交付分别使用本地 `api`／`apiBlob` 和托管 `requestJson`／`requestBytes`。Query 业务取消单独使用 `queryApi`／`runHostedQuery`，保留同一票据的准备、单次执行及取消确认；面板与内嵌 Query 的 host 分别暴露普通 `request` 与执行 `runQuery`；普通本地请求遇到第三参数直接拒绝，不静默忽略或转为 Query。托管请求的传输期限与失败作用域使用具名选项，预览重试计数由传输内部维护。终止 HTTP 传输不证明业务已取消或作者效果没有发生。

在原生资产保留来源上，本地业务调用须取得当前主文档的宿主桥及 Rust `NativeLocalHost::surface_contract` 投影的合同。原生宿主持有不透明能力，页面发送所选调用类别、准确编码正文，以及原绑定与请求标识。缺少原生接线或操作不可用时，页面显示明确错误。原生 Query 取消须等宿主接通完整票据生命周期后才能使用。页面退役或未收到回执后，仍沿原编号核对 Core 原操作。Windows 回环入口和托管 HTTP 各沿现有传输合同运行。

受控原生宿主可为通过资格核验的初始受管笔记签发一个作者表面。关闭准备将已确认的准确输入及修订号绑定到原表面和 Core 回执。工具包冻结输入后，Rust 排空已接纳工作，复核同一输入，再退役会话和派生状态。被替代或中断的关闭仍可恢复原 Draft。Ubuntu 上的 `297cd7a` 候选通过了 GTK Draft 的无改动关闭、编辑后关闭及重开，实际走了编辑器、原 Core 和普通关窗流程。重开的 Draft 与编辑后字节一致，原件未变，原进程均已退出。[GTK 验收](https://github.com/ZHYX91/weftext/actions/runs/46999964615)

GTK 受管启动先核验指定资料库和笔记，再提供有序保存、Query 定义检查，以及已接纳原保存的状态查询和结清。确认交付沿用原写入会话。Ubuntu 的 `c3cdc0c` 候选通过无改动关闭、实际 Ctrl+S 保存和重开。写入及重开的字节一致，原物理文件身份一致，三个应用进程均正常退出。仅草稿模式继续持久化当前输入。[GTK 保存验收](https://github.com/ZHYX91/weftext/actions/runs/47005164066)

Ubuntu 24.04 amd64 的 `0d94581` 另在独立托管 VM 上复用了已通过默认查看验收的同一份 Debian 包。该包由 `077c8e3` 构建，产品文件与 `83cf4c6` 一致，包的 SHA-256 为 `7acfab93eb39e07a2827a6b18f0407b26e3097462517c67f0dfd311225444bb5`。核对原包后，作业通过 apt 安装，由合成资料库的受控服务身份从 `/usr/bin/weftext-gtk-viewer` 打开受管作者窗口。真实 Ctrl+S 写入准确字节并保持原物理文件身份，重开后内容一致，三个应用进程均正常退出。库外对照文件保持不变，原显示与 broker／worker 进程均已清退，测试包已卸载。[默认查看验收](https://github.com/ZHYX91/weftext/actions/runs/47005984746) · [原始 Debian 包归档](https://github.com/ZHYX91/weftext/actions/runs/47005984746/artifacts/15673327868) · [安装版受管保存验收](https://github.com/ZHYX91/weftext/actions/runs/47010109572)

Ubuntu 的 `7b49cbb` 候选对真实中断的原保存打开 GTK 原生恢复窗口，提供两份只读原内容。明确选择保留当前文件后，窗口才允许打开编辑器。同一进程渲染并显示准确源码，回读保留原换行，随后正常关闭。另一进程核对了原操作终态和同一物理文件。[GTK 原生恢复验收](https://github.com/ZHYX91/weftext/actions/runs/47006697455)

Ubuntu 受控运行 `4e48724` 在文件已写、原提交事实尚未落盘时中断了本次有主保存。Core 通过同一原操作识别写入前和写入后状态，并拒绝第三状态、过期复核以及文件被替换后的决策。原 Plan 保留，明确选择保留当前文件后记录了原操作终态。新进程重开同一物理文件，核对了字节和原终态。[原生 Core 恢复](https://github.com/ZHYX91/weftext/actions/runs/47002990565)

源码插入范围与批注选区分别传递。引用、普通笔记链接与 LaTeX 使用按钮操作时的实时 UTF-16 编辑范围，折叠光标也是有效插入点；提交给原生引用 API 前才转换成 UTF-8 字节位置。没有编辑光标时保留获权阅读选区或文末插入策略，移动光标与取消预览不产生 Draft 编辑或保存。业务准备仍经既有 Core 确认；浏览器夹具中的 ACK 请求计数不证明物理 Draft 写入。

`scripts/ci_product_scope.py` 保守选择 PR 检查范围。只有 `app/src` 下的 `*.test.ts` 或 CSS、已登记的默认浏览器夹具或文档 Markdown 改动时，运行 Frontend／browser 和 Design 门，Windows 产品门记为跳过。生产前端模块及 HTML 入口共同进入原生宿主嵌入包，因此与共享类型、Rust／Core、构建配置、依赖、打包、CI 和未知路径一样，运行完整 Windows 产品门。选择器不可用、取差异失败或结果缺失时也运行完整门。文件改名同时核对删除和新增路径。`main` 推送与手动任务始终生成并检查完整 Windows 候选，并发设置继续取消过时的同分支运行。

在同一候选上补做平台验收时，手动运行 [Android 专项](ANDROID.zh-CN.md)、[Apple 专项](APPLE.zh-CN.md)或 [Linux 受控服务](LINUX.zh-CN.md)工作流。每次核对实际检出提交，分别记录所选范围和结果。常规编译通过只覆盖它实际执行的检查。

Rust 组保留原 workspace／all-targets Clippy，随后依次运行：

```text
cargo test --locked --workspace --exclude weftext-app --message-format=json-render-diagnostics -- --exact --skip reminder_device_state::integration_tests::capacity::reminder_64_member_permit_checks_within_its_real_monotonic_lifetime
cargo test --locked -p weftext-core --lib --message-format=json-render-diagnostics -- reminder_device_state::integration_tests::capacity::reminder_64_member_permit_checks_within_its_real_monotonic_lifetime --exact --test-threads=1
cargo test --locked -p weftext-app --message-format=json-render-diagnostics -- --test-threads=1
```

首条测试命令保留其他 Core／workspace 用例的默认并行度与全部默认目标，只把完整名称匹配的真实 64 成员许可用例交给第二条独立运行；[固定 Rust 1.99.1 的 libtest 实现](https://github.com/rust-lang/rust/blob/1.99.1/library/test/src/lib.rs#L498-L537)对 `--exact --skip` 采用完整名称相等，不排除名称带此前缀的新增用例。第二条仍使用真实单调时钟、原 5 秒硬期限和全部容量／授权断言，作为隔离时间基准；不缩减 setup、放宽期限或省略用例。第三条运行完整 App 默认目标。三条合计覆盖原 workspace 的全部默认 lib／bin／doctests，并保留当前 manifest 的默认 feature 选择；Core 当前没有可选 feature。独立 App Core／HTTP fixture 共享进程级后台 producer registry，服务退出必须排空该 registry，因此 App 用例之间串行调度。每个用例内部的 Tokio 多线程运行时、并发 HTTP、真实容量、退出排空及原截止时间保持不变。直接运行 App 测试或带名称筛选时也使用 `-- --test-threads=1`，不依赖私有环境变量。隔离时间基准通过不代表并行 I/O 压力下仍满足期限；此前并行压力失败保留为该次实际结果，不能用隔离通过改写。

App 中的编译器场景会启动真实 worker。优先使用 `mvp.py check --group rust`，由入口绑定同批 CLI；单独运行 App 测试时，须将 `WEFTEXT_TEST_EXECUTABLE` 明确指向当前源码构建的同批 CLI，并保留串行测试参数。缺映像的 setup 失败不代表编译场景已验证，不借旧程序或在测试中隐式构建兜底。HTTP 等待方退出后，渲染、PDF、Query 和原生 Notes 编译的后台 worker 继续持有并发名额。Windows Job 在后备清理期间继续持有名额。最终仍无法确认进程已退出时关闭准入。名额被占用时，本机编译等待，托管预览返回 429。托管准入关闭后返回 503。托管 Office 模板检查同样持有名额，直到后台解析结束。回归测试用受控后台任务和清理结果检验名额归属。

Windows 构建在固定双角色批次旁生成 `build-input-receipt.json`。`check --artifacts ABSOLUTE_RECEIPT` 在该回执记录的同一源码根执行，可用于实际 Git 检出或规范打包拥有的固定源码副本；它只复用这批产物字节，所选检查每次重新执行，不读取旧 PASS。回执严格绑定准确源码根／target／profile、完整公开源码与前端、双角色和原 catalog、实际顶层 Rust／Cargo／Node／npm 与所列明确构建配置；源码中的脚本、文档或 fixture 变化也要求新批次。每组边界及最终重新核输入；源根改变、缺失或未完成回执、非法路径、角色／字节／配置不一致均拒绝。资格观察要求外部 Cargo home、明确工具／SDK 路径及工具搜索目录为绝对路径；Cargo 配置中的自定义工具须以直接环境覆盖明确选择，未解析的 include、条件 linker 与 `[env]` 工具选择均拒绝，不猜测实际工具。它不证明所有隐式 SDK、系统库及传递依赖相同，也不证明可重现构建或整版验收。普通 `build` 继续支持没有 Git 元数据的解压 `source.zip`；`package` 仍要求实际 Git 产品检出，拒绝分组和外部回执，并在固定源码副本执行原完整检查与打包。

构建、检查和 Windows 打包入口在所选 Cargo target 的 `weftext-lifecycle` 下各自登记精确的输出、生成回执和依赖。失败和中断也会留下记录，产物资格仍由原检查确认。`python scripts/mvp.py retirement-plan --run ABSOLUTE_INVOCATION` 预览精确的候选对象。退役冻结构建、打包输入或交付目录时，须为同一源码根与 target 指定两个不同的当前及上一已验证候选。规划不会移除文件，执行前由原生清理入口再次核对活动和精确对象身份。

构建记录无法核实时，保留受影响 target 内的产物。原生清理入口可以核实某个已移除的源码检出确已归档，且对应运行已结束。该次运行的产物及记录的依赖继续保留，同一 target 内无关的产物可以独立评估。

规范 `package` 在真实构建返回后、完整检查之前，用现有 `dependency_licenses` 收集器，依据实际固定源码根、完整 metadata 和实际 built package IDs，核 Cargo 依赖与已安装 npm 包的许可原文。缺少原文立即停止打包并保留原物。随后 `package_windows` 从同批固定输入重新收集许可，只运行一次真实 SDK 资源／MSIX 生成，并生成完整 ZIP；原完整容器与 blockmap 校验通过后，才调用原全部检查。创建产物目录即写入 `INCOMPLETE.json`；此时只有未核定载荷，尚无 `PACKAGE.json` 或 `Unsigned local candidate` 成功标记。全部检查成功后，再核源码／前端／双 PE／catalog、许可原文与声明、SDK 工具、载荷／清单及容器完整字节和原摘要；只有仍相同才新建 `PACKAGE.json`、移除未完成标记并打印成功。SDK、容器、完整检查或最终复核失败都保留本次原物与未完成状态，不重建、不重试、不沿用旧 PASS。

Windows CI 初始化证据目录后，通过 `package --release` 构建一批固定的 release 产物。容器准备完成后，规范 CLI 阶段使用已选定的 Python 在固定源码根启动独立进程，继承本批的 target、linker 和 SDK，运行 `mvp.py check --release --group cli --artifacts ABSOLUTE_RECEIPT`。该阶段仅执行这一次完整 CLI 套件。CI 将原始报告绑定到两个程序的路径、大小、摘要和构建回执。用例缺失、失败或二进制不符都会中止打包。其余源码、脚本、前端、Rust 和 HTTP 检查沿用同批产物及原断言。完整打包成功后才能提供匹配的 ZIP/MSIX、PACKAGE 和 BUILD。CI 保留命令、标准输出、错误输出、退出码、诊断和未签名复核材料。获取方式及七天保留期见 [PACKAGING](PACKAGING.zh-CN.md)。 失败时保留原始控制记录、部分输出、SDK 日志及未入包材料。真实容量用例保留原五秒期限。复核包保持未签名、未安装和未发布状态。下载的回执继续指向原始源码根。

产品检查在开始时及每个实际阶段结束时核验冻结输入，失败阶段也会复核。上一阶段的结束核验同时覆盖下一阶段的入口，独立进程自行核验其输入。每阶段用单调时钟记录耗时，包括校验、各条 Rust 命令和各个 HTTP 脚本。检查目录保存 `check-timings.json`，无检查目录时在标准输出打印同一份摘要。子阶段耗时已计入父阶段。

CLI 合同入口保留业务用例与唯一报告，Win32／ConPTY、受控 relay、安全失败摘要及纯传输夹具分别放在支持模块。2048 个确定性 token 的 DOCX 夹具仍经过真实转换、多块下载和完整摘要／内容断言，不以模拟产物代替。并发输入测试在真实冻结捕获后确认原宿主的新 worker，再执行原修改并核特定后置拒绝和严格事件先后；不能用初始捕获失败、任意 409 或 worker 失败冒充撤权／依赖重验通过。

并发修改用例只测量实际变更 POST：策略读取、导入准备和保存所需的 Draft ACK 均在原总预算内先完成。确认 worker 仍运行后记录 POST 开始，要求它早于原请求交付；随后核准确回执与实际回读。客户端收到 ACK 的时点不是服务端发布时点，拒绝回包可先到达。策略核同一 generation 及完整目标值；输入序号、保存和集合成员变更各核其原身份与实际效果，保留原错误码和无泄漏断言。

校对／Office／集合成员变更的并发交付夹具构造 20,000 份原生段落内容，只投影数量及固定代表文字，使它们能在原显示树与 worker 输出预算内到达后置授权检查；整批展开超预算是容量拒绝，不能算撤权成功。真实容量／压力测试继续独立运行原规模与拒绝断言，不用这个有界交付夹具授予容量通过。

`scripts/mvp.py` 的共享 Cargo target 使用一份可丢弃的构建输入提示，不能把 Cargo `fresh` 或相对 dep-info 当成当前检出已编译的证明；[Cargo 的文件时间判据](https://doc.rust-lang.org/stable/nightly-rustc/cargo/compiler/fingerprint/index.html)并不替代源码内容身份。提示绑定实际 Rust／Cargo 程序与版本、本地／path／vendor crate 源码、构建脚本及外部嵌入资源，区分具体命令模式与源码根上下文，核原成功产物及本地构建脚本生成目录的内容摘要。未知或变化时，先核包名归属、生成记录、路径与写句柄，再精确失效当前命令所选 host／target、profile 下相关本地包及其实际依赖图反向闭包的生成式短 fingerprint，并调整当前本地入口 mtime；源码字节和旧冻结副本保留。这样覆盖 dep-info 仍指向 target 内旧副本的情形，且必须观察本地包及受影响反向依赖的实际 `compiler-artifact` 非 fresh。被本地 patch 影响的 registry 父包随之重编，避免旧 Rust 元数据引用已替换的依赖；不 clean target，无关 registry 依赖继续复用。本地 vendor 无旧同源资格也需重编当前入口；有有效内容与 unit／产物资格后保持复用，features／profile 仍由 Cargo 管理。

入口先取得同 target 的产品锁，再调用 Cargo 自有锁；固定角色副本完成前不释放产品锁。直接 Cargo 调用不受此产品锁约束，须按同 target 构建协调执行，不能据此外推任意未协作并发安全。Python 在读取输出或等待期间被中断时，仍排空自有子进程的输出，确认该确切进程退出后才释放锁，并重抛最初异常；收尾期间再次中断也不提前释放锁。每条编译命令开始前清除可用成功状态，只有输入内容稳定并核验实际产物后才更新提示。已完成的失败构建只保留独立通过核验的依赖库提示；测试失败可保留其已完成的编译事实，下次仍运行测试。编译状态未知、中断或源码变化均保持待定。该提示不是验收记录，不能代替源码／前端／程序冻结。现有检查内的 `scripts/test_cargo_cache.py` 使用无第三方的自有小型离线 Cargo 项目核旧 mtime、两个检出、normal／test／feature、本地 patch 经 registry 父包的重编及无关 registry 复用、失败和锁顺序；另用自有 Python 子进程核受控的仅父进程 SIGINT、输出／等待及重复中断。这些用例不冒实际产品验收或真实终端键盘行为。

宿主启动重构复用同一 `weftext` 程序和原 HTTP 检查；`cargo test --locked -p weftext-app -- --test-threads=1` 同时覆盖库中的既有消费者、持久目录／启动参数／浏览器错误和本机服务关闭回归。库的 `LocalService` 生命周期用真实监听及 Core 租约验证：重复占用拒绝，宿主停止后原端口和私有状态可重新取得；端口冲突不能留下租约。停滞交接测试实际阻塞同一交接 helper 的回调，核对超时返回、宿主运行时销毁，以及浏览器尚未完成时 HTTP 仍可用且停止可完成；它不冒充真实 Shell 扩展或浏览器验收。目录／启动器选择的纯测试只证明选择和错误语义，不作为 macOS／Linux 实机结果。继续按影响矩阵分别验真实桌面、worker 进程、权限、草稿及恢复；本轮不为结构迁移另建验收体系。

Linux Product 作业通过 `cargo test --locked -p weftext-export --lib` 执行共用 Office 和原生交换测试，核对编译及归档解析。受控 Linux 编译传输另须在 Linux 上执行既有 `cargo test --locked -p weftext-worker-broker` 及 `cargo test --locked -p weftext-app compiler_worker -- --test-threads=1`。Windows 执行仅覆盖共用严格帧／回执校验，不覆盖 Linux socket、取消、匿名管道取消或终局状态映射。显式运行的 `scripts/test_linux_worker_broker.py` 要求已独立审查的 root 所有部署，不得替换为无约束进程或省略失败的内核条件。宣称产品集成前，须对 broker 准确批准的产品映像执行托管渲染／编辑／引用授权及原操作回归。

GitHub 的 Frontend 作业在 Linux 上使用 Python 3.11，执行上述前端和浏览器组。按前述范围运行的 Windows 产品门使用固定 Node.js 24.19.0、Rust 1.99.1 和 Python 3.11，在同批固定源码的规范 release 包上执行独立进程回执检查。打包启动前和 CI 作业的最终检出检查会核对 GitHub 指定的提交，并报告暂存、未暂存和未跟踪的路径，遵循 Git 忽略规则。Design checks 继续独立运行。实际桌面输入、系统 IME、辅助技术、NAS、其他系统的产品验收和正式发布分别记证。作业定义见 [Product checks](../.github/workflows/product.yml)。

Windows 作业总预算为 150 分钟，容纳顺序执行的完整 CLI、Rust 与 HTTP 脚本。CLI 合同先于较长的 Rust 检查运行；失败时立即输出有界、脱敏的原异常和本用例近期子进程／relay 诊断，并标明本轮新建的结果目录与产物目录，避免把缓存中的旧结果当成当前通过。产品操作和各用例本身的截止时间保持不变。

外部 HTML 表格互操作使用 `node scripts/test_external_html_paste_browser.mjs EXE NEW_OUTPUT`，加 `--hosted` 验托管客户端。脚本从独立 HTML 页通过实际浏览器剪贴板验证取消、合并格、换行、空值、未选内容及单步撤销／重做。开头连续的完整列标题行用原生 `table.header` 保留，普通数据格保持数据格，网格粘贴仍核对目标表头。独立行组标题、混合表头及显式表头关联无法用这一路径保真时拒绝写入，原始 HTML 保留于正文插入对话框。此脚本覆盖浏览器产生的可信粘贴事件。Word／Excel 生产者另验。`--dev` 用于开发预检，候选验收消费 EXE 内嵌前端。

托管连接的独立面板故障由 `scripts/test_hosted_content_import_browser.mjs` 注入库配置目录 503 验证：准确报告该面板失败，资料导入和普通文档仍可使用；原 12 组导入／恢复／撤权用例继续执行。连接生命周期单测另核旧身份的迟到成功／失败不继续初始化或报告到新连接。此回归不自动关闭历史重启超时的根因问题。

查询浏览器验收对自有 `Other.typ` 的物理读盘，仅在 Windows `EBUSY` 共享占用时最多等待 5 秒并记录重试；其它错误直接失败。仍逐次比较原完整文件字节，不改正文、不改原断言或浏览器期限。此观察保护不证明原占用的内部持有者或根因。


原提交／结果交付修订沿同一 journal、Core 事务和受权消费者验证：`scripts/test_commit_delivery.py EXE [NEW_EVIDENCE_DIRECTORY]` 使用自有 TEST 库与真实 HTTP，保全部原件、请求／响应及程序对应，核原号重试、旧会话丢失、新输入后的保存依据、当前磁盘改版、坏 schema 下 capture／period 重试、实际提交后打开失败、持久取消与备份、无效 Unicode 的冻结字节摘要终结、UUID 别名及未知安装证据。该脚本接入 `scripts/mvp.py check`；Core 的确定失败注入另核提交后 Draft 更新，不把受控响应替换称为内部 Core 故障。测试专用 creation helper 严格解包新回执，不为产品保留旧响应格式。

开发 profile 仅将 `sha2` 依赖以 `opt-level = 3` 编译，测试 profile 继承此设置，避免每条 CLI 命令对大型调试程序做完整身份校验时执行未优化的哈希内环。其余开发代码仍沿用原设置；SHA-256 算法、原文件句柄上的完整读取、owner 资格和所有期限均不变，不缓存或省略校验。发布 profile 独立保持原设置。

## 按影响选择验证环境

独立 Capture 的浏览器回归检查保存的语言只请求对应消息目录。所选目录载入失败时回退到中文，切换语言须待新目录就绪，并保留当前输入及选区。用相同锁定依赖和构建配置比较主页面、Hosted 与 Capture 的首屏资源时，跟随各入口的静态 JavaScript 导入，按文件记录原始字节与 gzip 字节。原生启动耗时另在同一合格 Windows/WebView2 环境测量。

常规改动优先使用纯引擎、HTTP 和可用的无头／后台浏览器，避免占用宿主焦点。按本轮改动和实际消费者选择下表中的最小范围；仅有窄屏视口不算 Mobile，HTTP 或 DOM 赋值也不算真实输入法、触屏或辅助技术操作。

| 影响范围 | 优先执行环境 | 可证明的边界 |
| --- | --- | --- |
| 算法、Core、Query、保存协议与接口 | 仓库现有引擎测试、故障注入和实际程序 HTTP 场景；以同批固定 `weftext-cli.exe serve` 启动自有服务 | 证明所跑算法、接口及故障模型；进程中断不冒实际断电，Windows／NTFS 结果不外推其他文件系统。 |
| 浏览器布局、五档、草稿、导航与资源呈现 | 无头或独立后台浏览器，在相同候选上检查实际渲染及浏览器交互 | 记录真实浏览器与场景；前端单元测试不等于浏览器实测，浏览器模拟输入不建立 OS IME 或完整 AT 通过。 |
| Windows 安装／更新、系统文件集成、真实 IME 与辅助技术 | 按实际需要选择具备相应输入、捕获和正常关闭能力的本机桌面、Windows Sandbox 或独立 Windows VM | 本机使用独立测试资料，提前说明前台目的与时长，保护无关窗口；无需先迁移 VM。客体另验输入、产物回收和宿主焦点隔离。Sandbox 可启动不代表最小化、断开查看器或无人值守可用；重启和持久系统状态选择具备相应能力的环境。 |
| Linux／macOS 桌面及其文件后端 | 对应真实 OS 的独立测试机或合适 VM | 分别验证安装、文件语义、键盘／IME／AT、字体与关闭恢复；Windows、容器或 WSL 的命令行结果不建立该桌面通过。 |
| Android／iOS Mobile | 各自 Android 模拟器／iOS Simulator；无法由模拟环境证明的项目使用必要真机 | 分别验证系统文件访问、真实软键盘／触屏、生命周期、离线、字体及平台 AT；浏览器视口、模拟器或另一移动 OS 的通过不替代必要真机项目。 |

执行前区分三件事：**已声明**是工具或文档列出的能力，**可用**是本次实际环境、会话、输入与捕获能够工作，**实证**是指定候选的指定场景已经观察到结果。首次接入或环境能力变化时，用一个小场景确认隔离环境的输入、观察、正常关闭和结果取回，并记录宿主焦点、鼠标与剪贴板是否受影响；后续复用有效环境证据，只核对本次身份、会话与受影响能力。这只确认执行环境，不授予产品通过。当前仓库未记录上述 Sandbox、VM 或移动环境的 Weftext 产品实证。

启动失败、客体锁定、输入／捕获不可用或会话失效时停止该场景，明确记录未验证或工具错误，不静默回落宿主前台。确需前台的启动／重连或人工场景，提前告知用户所需操作与预计时长并安排短窗口；持续验收输入仍限定在目标环境。失败后只重跑受影响范围，不为维持后台执行而改变产品期望。

## 复现、回归与候选

下述浏览器／HTTP 命令的 `EXE` 均指定本次固定角色映射中的 `weftext-cli.exe` 绝对路径。浏览器脚本使用具备 JSON 整数原文及原样序列化能力的 Node.js 24 或更新工具链，以准确保留 Windows FILETIME 的 u64；缺少相应能力明确拒绝执行。共享启动器消费唯一 Ready JSON，正常关闭须核准确 OwnerIdentity 的关闭回执及原进程实际成功退出；未知结果保留现场，不作通过或自动重试。

问题复现保留原候选、环境和最小触发步骤，记录实际观察；只复现一个故障不能报整场景通过。修复后用新候选重跑反例和直接受影响的正常路径；实现、依赖与环境没有变化且身份可确认的通过结果可以复用。发布验收另核对目标平台承诺、此前未验证项及候选完整性，不能把复现或执行环境资格当成发布通过。

复用仓库的构建／检查／打包入口，每个平台的一轮候选只构建一次，再让后台、客体与必要人工场景消费同一份产物。默认 `python scripts/mvp.py check` 与 `package` 都会先构建并检查；按是否需要打包选其一。需要分组或跨进程检查时，使用本次构建打印的新回执，从回执绑定的同一源码根以 `check --artifacts ABSOLUTE_RECEIPT` 检查该批产物，不串联多个默认入口重复构建。Windows 打包参数、同次构建的 GUI／CLI 角色及严格离线材料前置见 [PACKAGING](PACKAGING.zh-CN.md)：`package` 在固定源码副本检查和生成，材料不全则拒绝完整候选。`package` 后在该打包候选上完成补充实测；源、依赖或打包内容改变则建立新候选并检查受影响范围，不沿用旧产物通过。其他平台尚未交付相应候选入口。

每个可交付切片只保留一份简短验收记录：提交或候选标识（必要时产物哈希）、目标 OS／浏览器／客体或设备版本、改动影响及场景、实际命令／手动步骤、通过／失败／未验证／工具错误、已知限制与必要证据位置。环境资格与产品结果分清；仅失败或关键操作保必要截图／片段，正常日志保摘要，不新建另一套验收事实库。用户真实输入与输出分开放置，原件不被测试覆盖。文档链接检查和有限模型不计作产品验收。

输入延迟使用 `node scripts/test_input_latency_browser.mjs EXE NEW_OUTPUT`，加 `--hosted` 测受控托管写作者。默认每条件 1000 次可信键盘事件，普通、十万行及 1 MiB 单行分别冷／热各三轮；完整源码与实际可见 DOM 同时核对。计时从 DOM keydown 到第二动画帧回执，是反馈上界，另存原始 Chrome Layout trace；浏览器传输、OS／IME、整机 steady memory、10 MiB／移动端及全套参照门不由此覆盖。`--smoke` 仅校准；`--dev` 使用当前开发前端，不作内嵌候选验收。每次保留原始结果及源码／EXE／脚本对应；失败或未跑不能记为通过。

同一输入脚本可用 `EXE NEW_OUTPUT --hosted --smoke --fixture=100k-lines --recovery-check` 检查大稿恢复：实际阻断服务端草稿交付，刷新后核完整未保存正文，关闭自有后端释放文件租约后核磁盘原件未变。该模式的少量输入只作校准，不替代完整时延矩阵；失败现场与普通退出回执分别保留。

`node scripts/test_hosted_personal_input_browser.mjs EXE NEW_OUTPUT` 在自有 TEST 库和独立无头浏览器验证未上传本人输入：仅注入后台草稿网络失败，实际撤权／401 后重新认证，核纯输入、账号分隔、准确基线恢复、共享 Undo、迟到原生回应、存储失败及原保存编号。程序赋值／IME 负向用例不授予保护文字来源。设置 `WEFTEXT_PLAYWRIGHT_MODULE` 可指定已安装的通用 Playwright 模块；不操作用户浏览器。该定向检查不代替完整候选验收或真实系统 IME。

安装开发前端依赖后，用独立 Chromium 运行 `node scripts/test_reading_outline_location_browser.mjs`，验证连续阅读时的大纲位置标记不会打断焦点、筛选或折叠。同名标题按渲染标识区分；测试注入 Core 数据，不验收打包宿主。

现有工作区浏览器消费者先通过 `scripts/_workspace_browser.mjs` 选择实际任务选项卡，再进入对应命令；对话框动作仍限定于自身范围。权限负例先确认仍可读的 inspector 已实际呈现，或检查原控制器自己的 hidden 状态。注释编号任务另核独立本人副本的续编、完成与重开，始终比较原恢复记录及原操作全对象，再核另一账号无副本 DOM 或值泄漏。结构任务注入稳定引用缓存写失败时，要求零新 writer 接纳且原稿／缓存不变；解除故障后仍由同一侧栏入口重试。

`node scripts/test_capture_workspace_browser.mjs` 通过明确的 `WEFTEXT_TEST_EXECUTABLE` 消费构建批次的 CLI 及相邻目录中的 catalog／receipt，使用新的绝对 `WEFTEXT_BROWSER_REPORT` 目录、已安装的 Chrome 和 `WEFTEXT_PLAYWRIGHT_MODULE`。它验证真实 Core、Capture 界面和 IndexedDB 之间的独立草稿切换、一次创建回包丢失与重开恢复；可选 `WEFTEXT_TEST_EXECUTABLE_SHA256` 限定程序摘要，`WEFTEXT_BROWSER_FIXTURE_PARENT` 指定独立短夹具父目录，默认使用系统临时目录。实际挂载组件的退役／迟到 schema 用例另由 `scripts/test_capture_mount_browser.mjs` 以受控传输验证。两者均保留自有资料及清理记录；真实 Core 检查另留原 owner 停机回执，不授予真实原生窗口、系统 IME、辅助技术或整包通过。

在 Windows 上，`node scripts/test_save_write_refusal_browser.mjs ABSOLUTE_CLI ABSOLUTE_NEW_OUTPUT` 使用开发前端和新建合成笔记。它先确认 Windows 允许读取并拒绝写入，再核对 Core 结束被拒的保存及原草稿可继续编辑。恢复原文件属性之后，核对一次显式保存、准确撤销和重做、唯一历史记录及两个宿主进程退出。

`node scripts/test_workspace_layout_browser.mjs ABSOLUTE_CLI ABSOLUTE_NEW_OUTPUT [--dev]` 在自有库和独立无头 Chrome 验证单一树展开、折叠保留父节点、功能区与文档标签、实际编辑器／选区／Undo、格式操作及响应式布局。默认消费程序内嵌前端；`--dev` 仅为当前开发前端诊断。CSS 等效缩放、合成组合键和浏览器结果不替代真实缩放、系统 IME 或读屏验收。功能入口按任务选项卡到达，不通过强制点击隐藏控件维持旧测试。

安装开发前端依赖后，用 `WEFTEXT_PLAYWRIGHT_MODULE` 和 `WEFTEXT_BROWSER_EXECUTABLE` 运行 `node scripts/test_ribbon_dock_view_browser.mjs`，验证五种宽度下“视图布局操作”各选项可点击、键盘焦点和 Escape，以及从阅读模式打开搜索不切换模式。此测试注入 Core 测试数据，不验收打包后的桌面程序。

`scripts/test_everyday_browser.mjs` 的本地及托管日常任务通过实际功能区进入相应命令；托管文档返回检查使用中央画布和源码编辑器各自的非零滚动位置，不以页面的 `window.scrollY` 代替画布位置。

### 正文选词改写对照

2026-11-30，在 Linux、Chromium 158.0.8127.0、1120 × 760 视口中，对 Gallery 0.4.1 和 Weftext 开发前端 [`4ccbab6a`](https://github.com/ZHYX91/weftext/commit/4ccbab6a841d91a3074c0d775e0b1d2affea22f1) 使用相同的人造段落。复现时，打开含有 `Paragraph 45 before the chapter.` 的文档，双击选中 `before`，用键盘输入 `after`，再核对整句及阅读位置。

| 环境 | 操作与实测结果 |
| --- | --- |
| Gallery | 等待段落可编辑后，在正文原地替换选词并移开焦点。核对本地 `doc.html` 已写入新句，重新加载后仍能读到。首次运行未确认段落已可编辑，未取得完整结果。随后等待可编辑段落就绪，连续两轮通过。 |
| Weftext | 在连续阅读中选词，点击“编辑此处”，确认源码编辑器仅选中该词，再键入替换词并返回阅读。新句出现在当前可见区域。使用真实工作区前端和 `scripts/test_reading_edit_switch_browser.mjs` 的受控 Core、渲染与 Draft 接口，安装版保存和重开另行验收。 |

在 Chromium 158.0.8127.36 中，对同一处改词按一次 Ctrl+Z 撤销，再按一次 Ctrl+Shift+Z 重做，两次均逐字还原对应的完整源码。改写、撤销、重做后分别返回连续阅读，段落均保持原来的垂直位置。此次复验使用开发前端和相同的受控 Core、渲染及 Draft 接口。

另用同一份三章、每章两段的人造文档，在 Chromium 158.0.8127.36 中将第二章 Beta 移到 Alpha 前面。Gallery 0.4.1 用章节把手和 Ctrl+Shift+↑ 移动，已保存 HTML 及重载后的正文顺序一致。WefText [`4cee95a1`](https://github.com/ZHYX91/weftext/commit/4cee95a1b534b548575610ce82a8da5b03dac881) 从大纲选择“整节上移”，预览后应用。编辑器完整草稿与 Typst 0.15.1 重新编译的阅读视图均为 Beta、Alpha、Gamma，六段正文仍各归原章。此次 WefText 测试运行原生 Rust 编辑和渲染，资料库启动与草稿传输使用隔离夹具。

全库搜索对照使用相同的 120 段中文测试笔记，在第 94 段查找“青石定位样本”，然后在该段末尾追加“校订完成。”。Linux 上使用 Chromium 158.0.8127.0，视口为 1200 × 780。Gallery 0.4.1 的 Ctrl+K 搜索显示摘要，打开后自动滚到命中段并高亮，编辑结果保存到 HTML，重载后仍在。WefText 从首页打开全库搜索，实际 Rust 搜索返回 UTF-16 范围 `[2998, 3004)`。点击结果后，编辑器将命中词选中并滚入视口，可直接继续用键盘编辑。两端都核对了全部 120 段，只有第 94 段改变。WefText 的打开文档和草稿传输使用受控接口。

另在独立测试库为 Obsidian 1.15.1 配置了 Dataview 0.5.68、Tasks 8.7.0 和 Omnisearch 1.32.0。系统拒绝 Electron 创建单实例套接字，未进入可交互窗口。本次没有可编辑的 Notion 测试工作区，也没有已安装的系统中文输入法，三项均未取得同任务结果。

## 发布

仓库自带构建、检查和打包入口。个人工作区只提供路径与本地环境。`python scripts/mvp.py check` 检查本地实现，`package` 生成带源码和声明的本地候选，两者均不上传或发布。

1. 确认发布授权、版本、平台、验收提交、未通过项和交付范围。核对最终产物哈希、对应源码、历史署名与[第三方声明](../NOTICE)。关键交接核对同一批产物。
2. 稳定标签使用 `v<主版本>.<次版本>.<补丁版本>`，三个字段均为十进制整数。首次正式发布前，在 GitHub 启用标签规则集，禁止更新和删除稳定标签。每次发布前核对实际标签名已受保护。按名称逐个保护时，先将完整新标签名加入规则，再创建标签。开发候选无需创建正式标签或空发布。
3. 在已验收提交上创建稳定标签，直接发布已验收的同一批产物。发布后核对远端标签指向、下载哈希和最小运行场景。修订时使用新版本，保留原标签。

历史交付修订另核真实 Core 结果首次读取失败后恢复可读、持续不可读时仍保 committed/receipt，以及 missing→期间提交→通用终结→typed 历史结果读取。适配器单元测试用自有目录确定移动和复位控制两次读取边界，不制造定时竞态；真实 HTTP 用例复用 test_commit_delivery.py，既有本地历史消费者由 test_v05_completion.py 核验。

同一交付入口再核原 X 正常移动后旧槽创建 Y、同 NodeID 物理替身、库根替身、另存为同字节替身、完整 Definition SaveRequest 重放及重启无旧 Session、enableSync 原 journal 状态。`scripts/test_creation_delivery_browser.mjs EXE NEW_EVIDENCE_DIRECTORY [CASE]` 覆盖真实接纳后刷新失败、原号补交的标签幂等与 Y／选区／Undo、另存为接纳及不可交付处置后沿正确 Session 继续保存、普通旧标签遇同字节物理替身、首次及查询文件保存坏回包后原号恢复、本地历史换 Session 后原号查询／终结、S 补交、后来 T 的比较门，以及真实冲突草稿处理响应等待期间输入 Y。浏览器 abort／500／延迟响应和坏包替换是明确的受控传输或交付故障，不称后端自然产生坏 DTO 或内部 Core 读盘失败。托管历史另跑实际授权矩阵，Core 内部故障点核首次 committed 与瞬时 Draft 警告，纯 TS 负例核坏 DTO／矛盾状态与重连。v0.6.1 初始化同族严格核原取消 resolution、无伪作者 Plan、准确原请求指纹与原字节、重启和迟到请求拒绝；各自证据边界分开记录。
