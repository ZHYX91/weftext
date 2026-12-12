---
source_language: zh-CN
translation_status: source
---

[English](ANDROID.md)

# Android 原生宿主

Android 工作流在 `test/android-engine-*` 和 `test/android-storage-capability-*` 的推送上运行对应的专项构建。主线、草稿评审和普通宿主候选继续执行通用 Android 检查。

`platforms/android/host` 是 Kotlin／系统 WebView 的原生宿主库。单独的 `:engine` 模块连接共同 Engine 的隔离 JNI 执行。`weftext-android-local-host-ffi` 让组合库把 Activity 绑定到自己已接纳的 Rust `NativeLocalHost`。初始合同仅提供 `Capabilities`。原绑定或 Activity 表面退役时，宿主撤销交付。Android 离线编辑仍须接齐已核验的生产 profile、应用入口和设备验收。AAR 编译和库测试各自证明其覆盖范围。

可选的 `android-settled-read` 准入使用 Android 原描述符持有固定私有 profile，并打开同一个 Core。它要求已有 profile、空日志、私有目录和准确实例锁，核验时不创建或转换 profile，随后只提供缩减的 Capabilities 返回。打开文档、恢复和作者变更仍须各自接通已核验的生命周期。

在独占的 API 35 x86_64 模拟器上，`24d99a0` 收到原 App/Core 的实际 Capabilities 回包。夹具核验了原实例锁被持有时拒绝、关闭后重取、原 profile 重开，以及对过期绑定、错误令牌、非空日志和 Save 的拒绝。两个 ABI 均已构建。原 App 和模拟器已退出，夹具已卸载。[设备验收](https://github.com/ZHYX91/weftext/actions/runs/46998377908/job/143896960102)

单独接纳的原件读取范围为一份 App 私有 Typst 稿件提供只读 Open。Core 要求先前已选择的准确路径和明确的根目录、原描述符所绑定的文件，以及原 Draft 目录为空。会话只在内存中使用 Android 身份。持久 journal 和 Draft 身份格式拒绝序列化它。`b2fad3b` 在独占 API 35 x86_64 模拟器上通过了实际 Kotlin/JNI/App/Core Open，回包包含准确原稿和新会话。其他路径、其他根目录以及会话重开均被拒绝。Save 和 Draft 持久化均拒绝，原稿和 Draft 证据保留，包及原进程均完成清退。两个 ABI 均已构建。[原件 Open 设备验收](https://github.com/ZHYX91/weftext/actions/runs/47005587224/job/143921162438)

## Android 只读启动入口

`:application` 首次启动时可设立私有存储，然后用 Android 系统选稿器选一份 `.typ`。原稿只来自当前匹配的选稿回包及 Android 的实际读取授权。读取采用 Core 的 2 MiB 限制并核对 UTF-8。一份授权只用于本次读取。

生产 JNI 使用系统 `noBackupFilesDir` 的描述符进行资格校验，设立 profile 时保留独立登记、原对象令牌和 `instance.lock`。一次无覆盖目录发布同时落下一份私有原稿、原请求号、原长度和摘要。再次打开时复核原对象和字节。未完成的发布保留证据，界面不会显示打开成功。启动器在 Android 11 上禁用应用备份，并明确将应用数据排除在 Android 12 及以上的云备份和 Android 设备间迁移之外。

`ci-local-host-jni-build --application` 生成带生产 Rust 所有者的 `androidApplicationDebug`，以及指向准确应用包的 `androidApplicationInstrumentation`。测试包使用实际启动器中的生产 JNI。Activity 调用原 Core 的 `Capabilities` 和 `Open`，显示只读源码，关闭时等待原所有者排空并释放租约。之后可重开同一私有原稿。Activity 恢复状态只保存未完成的选稿请求。

## WebView 与生命周期

`NativeHostActivity` 要求 Application 的实际 composition root 提供 `NativeSurfaceHost`。每次创建或进程恢复都产生新 surface generation 和新的消息对象，旧 WebView 历史、Core Session、授权、作者字节和结果回执不会塞入 Android Bundle。Bundle 仅保存滚动位置；草稿恢复必须来自原 Core 的持久记录。AndroidX `OnBackPressedDispatcher` 的返回回调等待原所有者确认草稿保留和关闭资格；Activity 退役只撤 UI 回包能力，不能取消 Core 已接受的作者提交。`onStop` 通知 owner，系统栏与真实 IME insets 由系统回调调整。

WebView 只加载 APK assets 的 `https://appassets.androidplatform.net/`。文件/content 访问、混合内容、任意下载、页面权限和网络请求被拒绝；外链只能由实际用户手势交还宿主。消息 listener 同时核实际 origin、实际 main-frame 和存活 generation，不相信 payload 自报。老 generation 的回包被丢弃。每个 surface 最多八个在途请求；输入 96 MiB、回复 256 MiB。字符串严格转标准 UTF-8，非法 surrogate/UTF-8 被拒绝，非 BMP、NUL 和 CRLF 不经 JNI modified UTF-8 或 shell 改写。`weftext-native-surface` 仅通知平台消息对象，不能表示 Core ready。

最终 APK 必须将[同一产品构建导出的原生资源包](NATIVE-ASSETS.zh-CN.md)打包到 `assets/weftext/`，由原生应用组装入口提供产物的清单摘要，并接正式前端 native transport。APK 资源按请求核验后交付。移动端／IME 仍须完成现有预编辑和生命周期验收。

## SAF 原件与交付

`SafDocuments` 只接受系统 `ACTION_OPEN_DOCUMENT` / `ACTION_CREATE_DOCUMENT` 回传的 `content:` 能力。仅在实际 grant flags 允许时保留持久授权，Activity 关闭不会释放授权；显式撤销才调用 `forget`。SAF URI 不是 Core 库目录、物理文件身份或发给 Server 的授权路径。

通用原件暂存只读流入 `noBackupFilesDir/android-original-inputs/<原请求号>.original`，以 create-new/0600/no-follow 发布并同步文件、目录；16 MiB 实读预算、长度与 SHA-256 验证独立于 provider 声明。失败保留部分证据，始终不删除或覆盖原件。暂存文件是纯输入，不是第二个业务仓库。

输出只写 CREATE_DOCUMENT 得到的目标，先冻结完整字节并核摘要，再由真实 owner 持久绑定原请求号、目标 URI、artifact 长度与摘要，才允许一次写尝试。已知非空目标拒写。输出上限 64 MiB，写后读回核长度/摘要；provider 拒绝、失联或不允许读回均保留 unknown。重建后调用 `verifyDelivery` **只读核对原 URI**，不能再打开原目标重写，也不自动另建文件。Verified 只证明观察到一致字节，不冒充 provider 的断电持久承诺。SAF 交付状态不能替代 Core 原操作状态。

## 隔离 worker

`:engine` 的 `IsolatedEngineWorkerService` 继承 `FrozenWorkerService`，清单声明 `isolatedProcess=true`、`exported=false`。每任务以 `bindIsolatedService` 创建新实例，最多两个在途 OS 实例。该 worker 只接收冻结输入。JNI 调用前再次核隔离 UID，并且只使用定长的只读 direct buffer。96 MiB SharedMemory 在发送前撤所有可写映射并降为只读，worker 再拒绝可写映射，按原字节摘要核对后持有映射至同步调用返回。共同 Engine 的回复上限为 24 MiB，经原 reliable pipe 核任务号、长度、SHA-256 和 EOF。文档渲染、Notes 和批量 Query 沿用 [共用冻结执行](NATIVE-HOST.zh-CN.md) 的原始格式。

worker→owner Binder 回调绑定原任务号，owner 读取内核 calling PID/UID；回包必须匹配该观察。启动单调时间是 worker 报告，不能冒充独立内核创建时间。取消只对原任务/原 Binder，预启动取消也保留绑定直到精确死亡观察。worker 自身 watchdog 最多 60 秒后终止自己的隔离进程；不能按进程名杀 Core/宿主。`result` 完成和 `terminated` 的精确 Binder death 是两件事，超时不伪造死亡，也不放行未知旧实例的替代进程。原 IO 已提交后，框架的断连/空绑定通知不能抢先否定正在校验的完整 pipe；结果由原 frame、EOF、长度和摘要、显式取消及独立 deadline 决定。调用 cancel 仅请求取消，返回不表示进程已终止。

`androidTest` 的六项 Probe 测试只测隔离 UID、私有文件/网络拒绝、取消/watchdog、32 MiB 完整回复摘要、实际身份已观测后立即死亡连续三次及 app-private 文件系统/进程事实，明确不是 Engine 实现或产品功能验收。Java 没有提供的 birth/opaque 资格保持未测，不把 inode 当 Core 持久身份；祖先 FD 拒绝也按原错误记录。

私有文件探针由 App 独占创建原件，跨隔离调用持有原 FD，并从同一路径重开核对设备、inode、长度与字节。实际 `ENOENT` 记录为隔离进程视图下的路径不可见，`EACCES`／`EPERM` 记录为权限拒绝。成功打开或其他错误使测试失败。网络探针只接受实际 `EACCES`／`EPERM`。

第七项是单独的 NDK 存储探针，只进入 instrumentation APK。它从 Android 提供的 `noBackupFilesDir` 实际 FD 开始。已有真机探针记录过 `/data/user/0` 的符号链接和更高祖先的访问拒绝。原生探针对单个自有目录验证 FD 相对操作、同设备、拒绝符号链接、独占创建和相斥 `flock`、`renameat2(RENAME_NOREPLACE)` 的碰撞和发布、文件和目录 `fsync`、精确字节重开及清理后缺失；任一必需操作失败将记录阶段及 errno 并使该用例失败。

`statx` 分别记录出生时间在重开与替换对象间的关系。独立的可选分支使用 `XATTR_CREATE` 写入 `user.*` 测试令牌，核验拒绝覆盖、重命名、全部数据文件 FD 关闭后重开，以及同名同字节重建后令牌未继承。xattr 不可用或观察不符时保留独立阶段和 errno。探针不执行 Android 15／16 App 系统调用名单外的原始 `openat2` 或 `name_to_handle_at`。该测试不建立跨进程重启、设备重启或实际断电的可靠性，也不授予 Core 持久身份资格。SAF 文件仍由明示导入与交付接入。正式 Android Core 只能落到其合格的应用私有库。

## 构建与验收

单一入口：

```text
python scripts/android.py check
python scripts/android.py build --gradle-home <绝对Gradle8.13目录> --sdk <绝对SDK目录> --java-home <绝对JDK目录> --ndk <绝对NDK-r28c目录> --state-root <本工作区runtime/build下独占目录>
```

默认离线。首次依赖下载须显式加 `--allow-dependency-downloads`。应用与夹具使用 SDK Platform 36 编译，目标 API 为 36，最低 API 为 30。构建使用 Build Tools 35.0.0、JDK 21、Gradle 8.13、NDK r28c（28.2.13676358）、AGP 8.13.2、Kotlin 2.3.21、AndroidX Activity 1.11.0 和 AndroidX Webkit 1.14.0。入口不安装 SDK/NDK/目标、不接受许可证。Gradle 用户缓存、项目缓存、Kotlin 数据、临时文件和产物归独占 state，不借其他项目环境。

Windows 构建和设备入口接受工作区 `repos/weftext` 主检出或 Git 双向登记指向它的 linked worktree。状态、构建回执和设备计划归该工作区的 `runtime/build`。计划使用当前同一检出的成功 Windows 构建回执，并核对其源码和 APK 摘要。

实际任务为 `:host:assembleDebug`、`:host:lintDebug`、`:host:testDebugUnitTest`、`:host:compileDebugAndroidTestKotlin` 与 `:host:assembleDebugAndroidTest`。最后两项编制 OS instrumentation fixture APK。构建核验实际 APK 的 `minSdkVersion=30`、`targetSdkVersion=36`、instrumentation 身份及 x86_64／arm64-v8a NDK 库，且核对宿主 AAR 未包含该探针。设备入口在安装前用固定 SDK 的 `aapt2` 独立复核清单。设备作业使用 API 35 x86_64 AVD，分别核对实际系统 API 和 APK 目标 API。

GitHub 托管 Linux 门禁通过 `ci-build` 使用同一组 Gradle 任务与产物检查。它核对 `GITHUB_SHA` 的干净检出，使用每次尝试的新 `RUNNER_TEMP` 目录、通过 SHA-256 核验的 Gradle 8.13、Temurin 21.0.10+7、Android Platform 36 revision 2、Build Tools 35.0.0 和 NDK r28c。独立验证 Android 候选时，将包含 Android 工作流路径变更的准确提交推到 `test/android-host-*` 分支，回执绑定该次 push 的 `GITHUB_SHA`。回执和日志记录 AAR、JVM、lint 与双 ABI instrumentation 编译。设备验收仍走独立 Windows 原生设备入口。

[Android 工作流](../.github/workflows/android.yml) 有单独的 Engine 编译任务。通过手动运行的 `build_engine` 选项启用，或把包含工作流关注路径变更的准确候选推送到 `test/android-engine-*`。任务先构建同检出的前端并运行可移植 FFI 测试，再调用 `ci-engine-build`。该入口增加 `--rust-bin`，要求安装 Rust 1.99.1 及 `x86_64-linux-android`、`aarch64-linux-android` 目标。状态根为本次独占的 `RUNNER_TEMP/weftext-android-engine-<run>-<attempt>`。入口绑定 NDK Clang、Cargo 锁定源与原前端资源，编译两份 Android API 30 ELF 动态库。它用 NDK 工具核两份库的架构及 `JNI_OnLoad`、`weftext_frozen_worker_v1`，再从 AAR 和 APK 读回原库摘要与测试用的样式、笔记模块字节。新 Cargo 缓存首次需要明确允许依赖下载。默认 OS 门禁保持原入口。

Engine 夹具从 Cargo 原产物消息取得实际动态库路径，记录每份 ELF 的长度、摘要和符号。[原生资源包原件](NATIVE-ASSETS.zh-CN.md) 只在 APK 的 `assets/weftext` 放一份。AAR 无额外资源包或内嵌编译字体，构建检查两份 ELF 均不含任何一项完整原字体。APK 的 27 项原编译字体须各只有一个未压缩成员，实际长度和摘要与原件一致。夹具上限是单份 ELF 192 MiB，双 ABI 与共用资源包合计 640 MiB。正式包仍须独立实测体积。

隔离 Service 向 JNI 传本应用的原 AssetManager。共用 Engine 只按发行清单的固定名字请求编译字体，业务请求无权选择路径。JNI 取得原 APK 成员的只读描述符，由 Rust 持有相应只读映射供 Typst 使用。缺失、已压缩、长度或 SHA-256 不符、字体不可用都会使本次执行失败。流式与分页 Render、Query、Notes 共用同一个字体提供者。Android 不读取系统字体，也不会回退到内嵌副本。

通过 `run_engine_emulator` 或将准确候选推到 `test/android-engine-device-*`，可用现有私有 API 35 x86_64 AVD owner 运行 Engine APK。安装前核对原编译回执、原 APK、包内两项原生角色和夹具资源字节。四项测试分别通过六个原 worker 覆盖动态冻结渲染、缺失文件、Query、中文分页渲染、原模块 Notes 和类型化失败。分页用例核对 PDF 内嵌中文字体子集，并用 Android PDF 渲染器从两页分别读回预期中文。每次调用记录原 Binder 的 PID 和 UID、回复摘要、已确认的进程退出，以及从冷调用开始到回复和退出的耗时。回执还记录现有 30 秒看门狗预算减去冷调用回复耗时的带符号差值。看门狗从受理时启动，冷调用耗时还包含绑定。编译与设备结果分别记录。x86_64 模拟器结果不能作为 arm64 真机、Core 或完整 App 的验收。

2026-12-03，API 35 x86_64 模拟器上的 `13df340` 安装版 Engine 夹具通过全部四项用例。Android 用实际 Noto Serif CJK SC 子集渲染并核对了两页中文。六个原 Binder worker 均已退出，含绑定的冷回复为 1,032–4,783 毫秒。两个 ABI 在 APK 共用一份 209,472,148 字节的原字体。按准确内嵌基线 `cd970d7` 和候选 `13df340` 核对，测试 APK 从 401,999,107 降至 256,494,336 字节，AAR 从 390,778,051 降至 34,036,820 字节，x86_64 和 arm64 ELF 分别缩小 82.25% 和 83.51%。内嵌基线未记录逐次冷调用耗时。 [内嵌基线](https://github.com/ZHYX91/weftext/actions/runs/46978848210) · [Engine 设备结果](https://github.com/ZHYX91/weftext/actions/runs/46991271362/job/143880567051)

选择 `run_storage_capability` 或把包含工作流关注路径变更的准确候选推到 `test/android-storage-capability-*`，即可构建并运行独立的 Core 只读目录能力夹具。`ci-storage-capability-build` 构建原 `weftext-core` 包中仅适用于 Android 的 Cargo 示例，并核对 JNI 导出、两种 ELF 架构及打包后的库摘要。原生库仅进入 instrumentation APK。私有 API 35 x86_64 模拟器任务核对同次尝试的回执与 APK，从 Android 读取实际安装包的 UID，并在普通应用 instrumentation 进程中打开该包的实际 `noBackupFilesDir`。

夹具先创建一次性对象，再调用实际 Core 的 Android 只读接口。它检查独立的根目录租约、同挂载点内按 FD 相对打开、目录和文件原令牌读回、无效路径段和符号链接拒绝，并区分同名同字节替代件与保留的原件。系统允许创建硬链接时，夹具核验 Core 拒绝存在多个硬链接的文件。系统以 `EACCES` 或 `EPERM` 拒绝创建时，夹具记录原始 errno，并核验硬链接名称不存在。释放首个租约后，它在同一进程重新取得租约并再次读取原件。已部署 Core Profile、生产写入、设备重启、断电行为与 arm64 真机各有独立验收条件。

Core 也可在持有的原目录或文件 FD 上核对 ext 系文件系统身份。读取 inode 代际前会复核本轮挂载点、设备、所有者和原令牌。重新比较时须从本轮合格的根沿原路径打开，并且 UID、设备号、inode、代际、对象类型与令牌均须一致。挂载 ID 可随重启改变，每次在当前进程单独复核。该证据只在受信的应用私有范围内使用，无法认证同 UID 或 root 的行为。在 ext 上，夹具比较两次租约中的实取得值，并核验复制令牌的同名替代目录和文件无法与保留的原件匹配。其余文件系统应拒绝该身份查询，原有只读检查照常执行。

API 35 的 `2b79434` 夹具还验证了文件同步、原子无覆盖发布、父目录同步和原物理对象重开。拒绝覆盖后，已占用目标和暂存文件均保全原字节与身份。`930b363` 的夹具另在 Android 实际私有 FD 核对了类型化 ext 身份，覆盖复制原令牌的替代件。`5c85456` 的 App 桥接夹具核实 Kotlin 和实际 JNI 库拒绝未签发的宿主和表面。 [原子存储](https://github.com/ZHYX91/weftext/actions/runs/46984129722/attempts/2) · [类型化身份](https://github.com/ZHYX91/weftext/actions/runs/48146785224) · [JNI 注册](https://github.com/ZHYX91/weftext/actions/runs/46991623157)

同一存储仪器入口通过夹具 feature 调用 Core 私有写入能力。它在原应用租约内持有原父目录和只读 FD，仅以无截断方式取得原文件的读写 FD。在文件同步、同父目录无覆盖发布和目录同步前后检查原父路径与 ext 身份。夹具核对目标已占用、暂存文件或父目录被复制原令牌的替代件取代，以及重取租约后的原件读回。结果未确认时保留文件系统证据，供后续恢复判断。生产原稿保存和 Core 的原操作日志有各自的验收条件。

同一仪器入口现包含一次性 Profile 中的 Core v5 原操作日志夹具。它复用共用 Plan 校验、日志分桶与记录名称、原稿写入和提交编码，并冻结直接父目录与原稿的 ext 身份。夹具在发布 Plan、原文件改写及同步、发布提交后分别重取租约，并始终使用同一操作号。前两次重开须查无提交，重复发布须无法替换原提交。生产 App 和 SAF 继续使用现有只读范围，导入摘要记录文件选择器交付的原始字节。

私有 Draft 夹具在同一份已准入原稿上调用 Core 的常规 Open 和有序 Draft 接口。权限只覆盖该原稿和它的当前 Draft 记录。夹具核验已保存视图 ACK、两次作者编辑、原样重试 ACK，以及重取租约后恢复最新 Draft，原文件仍保留导入时的字节。该夹具要求 Save 在事务启动前拒绝，实际文件改写和提交由独立 v5 日志夹具覆盖。

同一仪器随后只为刚恢复的私有原稿准入一个确切 Save 操作。它沿 Core 的常规 `save_ordered` 入口，持有原 ext 父目录和无截断重开的读写 FD。Plan、原稿观测和 Commit 进入原 Core 日志分桶。夹具核验拒绝另一操作号、按原请求重试，以及重取租约后按原号读回提交和按原 ext 身份读回原稿。提交仍只发生一次。写入权限只在存储仪器中启用，生产 SAF 继续对导入原稿使用只读资格。

在 [Android 托管工作流](../.github/workflows/android.yml) 选择 `run_local_host_jni`，或将关注路径有变更的准确候选推到 `test/android-host-owner-*`，可复验原始 Kotlin／JNI／App／Core 的只读 Open。选中此入口后，`ci-local-host-jni-build --application` 复用同一运行机、同一构建尝试中常规宿主构建已成功准备的 Gradle home，并在编译两种 Rust ABI 前解析启动器和 JNI 的 Gradle 任务图，实际执行启动器 lint。常规宿主与启动器各自保留构建回执和设备包。本作业传递 `:local-host` instrumentation APK、带生产 Rust 桥的启动器 APK、无 JNI 的配对 instrumentation APK 和本次构建回执。运行作业核对精确 APK 摘要、目标包和两种 ABI 的原 JNI 字节，先跑原来的两个用例并卸载原夹具，再在同一独占 API 35 x86_64 AVD 安装启动器和配对测试包。运行证据按实际安装的启动器 UID 绑定 Activity 观察，并核实卸载两包及模拟器进程清退。

一次性 `:local-host` 测试包还通过 JNI 驱动 Rust 的 `AuthorSurface`，对系统私有无备份目录内一份合成 Typst 原稿验证草稿确认、有序保存和原操作号查询、关闭证明、所有者排空，以及新 Core 所有者重开原日志后恢复最新未保存草稿。设备回执单独记录作者链路，并绑定到原夹具进程和操作号。启动器包使用自身只读的 Kotlin／WebView 路径。

独立的启动器测试在 Downloads 发布一份合成 Typst 文件，按 MediaStore URI 核对显示名和字节。经系统文件选择器选中后，它检查启动器已获得该 Downloads 文档 ID 的显式读取授权，再读回同样的字节。如果选稿失败且系统选择器仍处于前台，作业会保全可见的无障碍控件和有大小上限的画面。

原两项仪器用例核对实际 JNI 注册与未获权句柄拒绝、同一所有者的 Capabilities 和一份私有原稿的只读 Open。回包必须包含准确原稿和原会话。其他路径或根、会话重开、Save、Draft 持久化都要拒绝，原稿与草稿证据须保全。`af10b16` 和 `87ad145` 通过了原两个用例。启动器门禁核对系统选稿、取消、准确保留 Unicode 和 CRLF、系统返回及新进程重开。API 35 AVD 的系统返回必须关闭原所有者，再次启动时由新所有者读取同一原稿。原进程退出后按实际应用 UID 核对原请求号、inode、长度和摘要。启动器门禁以自身完成回执为准。待验范围包括受管资料库设立、WebView、编辑、保存、系统输入法与真机。 [原集成验收](https://github.com/ZHYX91/weftext/actions/runs/47010117615) · [主线原用例](https://github.com/ZHYX91/weftext/actions/runs/48091247333)

`device-plan --sdk ... --java-home ... --state-root ... --build-result <本次result.json>` 从成功构建的实际 APK 角色/摘要生成新独占计划，只预览。核过计划后，`device-run --plan <绝对plan路径> --plan-sha256 <准确摘要>` 才在同一 owned Job 中运行。系统镜像必须已经安装，AVD/Android 用户目录均为本次新路径，私有 ADB server 使用 5047、设备 console/ADB 使用 5580/5581；不连接系统 5037 或其他项目 AVD。纯 OS probe 不证明完整 App、Core 或真实 IME 已通过。

Windows SDK 本身仍读取当前用户已初始化的通用 console token 与 ADB user key；这些路径不能靠 `ANDROID_USER_HOME` 或伪造 `USERPROFILE` 搬迁。入口只取文件属性，绑定卷/文件 ID、长度与修改时间，以 `FILE_READ_ATTRIBUTES` / `FILE_SHARE_READ` 持现存 handle 跨整个 owned Job，禁止本轮写入或删除共享，结束再核元数据。凭据内容只允许同一官方 SDK 内部只读，不进入模型、日志或计划；缺失、空、reparse 或改变则停止，不自动初始化或放宽共享。全局 `adbkey.pub` 与 `adb_known_hosts.pb` 必须前后均不存在；本轮不配对、连接或信任其他设备。

为避免模拟器把用户私钥复制进测试目录，计划在全新的 `emulator-home` 内单次调用官方 `adb keygen` 创建专用短期测试 key pair，`ADB_VENDOR_KEYS` 只指这把 key。两输出事先必须不存在；失败或未知保留原输出，只核身份/长度元数据，不覆盖、换名重试或读取私钥内容，也不纳入产品包。子进程清除继承的 ADB/Android verbose/debug 配置、`NETSIM_ARGS` 和 `LOCALAPPDATA`，让 discovery 走私有 emulator home；`ANDROID_ADB_LOG_PATH`、TEMP/TMP/TMPDIR/ANDROID_TMP 指向本次目录，`ANDROID_EMU_ENABLE_CRASH_REPORTING=0` 关闭模拟器 crash reporting。命令显式关闭 BluetoothEmulation、Uwb 和 WiFiPacketStream，核实际端口进程为官方 headless 可执行文件；owned console 必须实际报告认证开启。该开发机工具条件不属于 Android App 的用户流程。

本轮 Windows 构建以挂起进程加入独占 Job 后再启动，涵盖 Gradle 的 single-use JVM。整树 4 GiB 内存上限、25 分钟期限、宿主可用内存 4 GiB 护栏只停止本次 owned tree，核所有子进程退出后才完成。结果保存本次源摘要、准确 argv、PID、资源峰值、原日志和 AAR 摘要；不把 launcher 退出当全部 Java 已退出。

实际阶段须分别记录：源静态检查；AAR/单元/lint；自有 headless AVD 的 OS 负例；真实 Core/JNI 离线编辑、原号恢复和导入导出；系统 IME 组合/选区/撤销、键盘、旋转、返回、进程重建、权限撤销、unknown 交付；双语实际 UI 与无障碍。未运行的阶段保持未验。模拟器须本工作区独占配置，不复用其他项目 AVD。

托管模拟器由 `test/android-emulator-*` 或手动 `run_emulator` 启用。独立设备作业绑定同次编译 APK，并核对实际 KVM、原 AVD、ADB 所有者、卸载和清退。`6de1a66` 在 API 35 x86_64 上通过七项探针及原进程清退。新增长期存储资格测试在同一测试 APK 上独立记录旧进程消失和同 UID 新进程的目录／文件身份读回、同名替换及测试原件清退。设备重启、断电和 Core 持久身份另有验收条件。 [原始托管运行](https://github.com/ZHYX91/weftext/actions/runs/46966657279)

跨进程存储夹具还在原应用进程退出前后，对原目录和文件的 FD 查询 `FS_IOC_GETVERSION`。新进程也查询同名的不同 inode，先复制并核对原令牌及文件字节。回执记录文件系统类型、设备号和 inode，并为每个 FD 保留 32 位代际值或查询返回的原始 errno。不同 inode 返回相同代际值、权限拒绝及不支持该 ioctl 都按实记录。设备重启、inode 再使用及 Core 持久身份仍需单独验证。 [原跨进程运行](https://github.com/ZHYX91/weftext/actions/runs/46969175793) · [Bionic 请求 ABI](https://android.googlesource.com/platform/bionic/+/02ed7ea425effff4ac7f729456e732304198b815/libc/kernel/uapi/linux/fs.h#149) · [Android common ext4](https://android.googlesource.com/kernel/common/+/6b8fa3c7e38bbd7e08a5b8cfa49879c34f10b4b2/fs/ext4/ioctl.c#1246) · [Android common F2FS](https://android.googlesource.com/kernel/common/+/6b8fa3c7e38bbd7e08a5b8cfa49879c34f10b4b2/fs/f2fs/file.c#2216)

重启试验在同一次运行的同启动探针之后，另用一份合成输入。运行器通过原私有 ADB 服务器按 serial 请求同一 AVD 正常重启。它等待 Android 就绪并确认内核 boot ID 变化，再核对 AVD 身份与已安装包的 UID，随后重开原目录和文件。`storageDeviceReboot` 回执记录文件系统、设备号、inode 和代际值的对照。代际结果为 `same`、`different` 或 `unavailable`，描述符原始记录保留对应 errno。同一次启动内的跨进程探针继续记在 `storageProcessReopen`。实际断电、inode 回收复用和生产 Core 持久身份仍需分别验证。 [API 35 同启动代际原运行](https://github.com/ZHYX91/weftext/actions/runs/48139159304)

`81b9b3c` 在 API 35 x86_64 模拟器上实际正常重启后，同一应用 UID 读回的原目录和文件保有 ext 类型、设备号、inode、代际及原令牌。当前挂载 ID 改变。复制原令牌的同名替代对象的 inode 和代际均与原件不同。这一回执来自 Android 原始探针。 [重启运行](https://github.com/ZHYX91/weftext/actions/runs/48142148438/attempts/2)

依据：[Android 原生桥安全](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges)、[SAF](https://developer.android.com/training/data-storage/shared/documents-files)、[SharedMemory](https://developer.android.com/reference/kotlin/android/os/SharedMemory)、[独立隔离绑定](https://developer.android.com/reference/android/content/Context#bindIsolatedService(android.content.Intent,int,java.lang.String,java.util.concurrent.Executor,android.content.ServiceConnection))、[AGP 8.13](https://developer.android.com/build/releases/agp-8-13-0-release-notes)、[NDK Clang 目标](https://developer.android.com/ndk/guides/other_build_systems)、[Android 15 Bionic App 系统调用规则生成器](https://github.com/aosp-mirror/platform_bionic/blob/android-15.0.0_r1/libc/tools/genseccomp.py)。
