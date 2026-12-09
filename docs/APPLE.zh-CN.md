---
source_language: zh-CN
translation_of: null
translation_status: source
---

[English](APPLE.md)

# Apple 原生宿主

`platforms/apple` 是面向 macOS 13／iOS 16 及以后系统的 Swift 宿主库，当前不是可安装的 Weftext 产品。[首轮 CI](https://github.com/ZHYX91/weftext/actions/runs/39703298589) 已在实际 macOS 15.7.9 arm64／Xcode 16.4／Swift 6.1.2 上通过编译与五项纯策略 XCTest，并完成 iOS Simulator SDK 的 arm64／x86_64 编译。[后续 CI](https://github.com/ZHYX91/weftext/actions/runs/39727579932) 又通过包含真实 WKWebView 的全部十二项宿主测试及 generic iOS Simulator SDK 构建；对应宿主源码未变。这些结果只覆盖宿主 fixture，没有运行 iOS Simulator 或完整 Rust Core 产品，不能关闭 LC10、IM10、输入法或辅助技术要求。

`NativeWebSurface` 由应用 composition root 注入 `AppleHostPort` 和同次产品构建的 `BundledAssets`，且显式选择准确的 WebKit data store。`RustAppleHostPort` 使用 `weftext-apple-local-host-ffi` 提供的[版本 1 C ABI](../platforms/apple/Sources/CWeftextAppleLocalHost/include/weftext_apple_local_host_v1.h)。Rust composition root 从已接纳的 `NativeLocalHost` 创建绑定，并保持原 owner 的运行时存活直至排空。ABI 不授予 profile 或文件系统权限。Swift 将原始请求字节交给同一个 owner、调用注册表和业务解码器，并在回调期间复制原始响应字节。

每个实际 WebView 和文档代次都由 `AppleHostPort.issueDocument` 取得原生 owner 签发的 `AppleHostDocument`。适配器使用 Rust `NativeLocalHost::surface_contract` 的原始元数据构造 `AppleLocalContract`，保留不透明的 Rust surface，沿原桥传递业务字节。可信主文档启动时获得深度冻结的 `window.weftextNative.localContract`，其中只有 schema 版本 1、owner／surface 绑定和 owner 提供的调用目录。签发失败时不开始导航。提交被拒时由 Swift 回收回调上下文。提交获接纳后正好回收一次，即使界面已退役或观察任务在结果可知前结束。退役和取消停止向该文档交付，已接纳操作继续归属原 owner。AppKit／UIKit 仍须取得接纳 Apple Core profile 的生产入口并接齐完整应用。

宿主记录原 WebKit 导航的初始加载、提交、完成与终止失败。应用仍须观察自己页面的实际就绪。导航失败或 WebContent 进程终止时停止界面交付。owner 退役失败或仍在加载的页面后，下一次尝试使用新的 WebView，将一次性进入资格交给新请求。若 WebKit 未启动导航，调用方可显式发起一次新加载。

桥仅接受准确 WebView 的 main frame、`weftext-bundle://app` origin 和当前 surface generation；失效或重开后的晚回包不能进入新页面。JavaScript 桥还将 Promise 的成功和失败交付同时绑定到原 Document 身份，防止旧回调借 WindowProxy 写入替换后的页面；原页面仍可观察时，退役继续明确拒绝为 `retiredSurface`。最多 64 个在途交付，输入 96 MiB、响应 256 MiB。该门只控制 UI 交付，不证明 Core 获权、持久化或关闭保稿。页面退役不取消已接受提交；窗口关闭／重载仍须实际 owner 的作者输入切面证明。只有同一个 owner 接齐这些合同后才能交付 AppKit／UIKit 应用。

将[同次构建的静态资源包](NATIVE-ASSETS.zh-CN.md) 作为 `WeftextWeb` 放入应用 bundle 的资源目录，并把构建记录的清单摘要传给 `BundledAssets(bundle:expectedManifestSHA256:)`。启动时打开资源包并核对清单。每次 scheme 请求仅相对持有的包目录打开清单中的对应成员，验证长度与 SHA-256，再按记录的类型交付。拒绝链接文件或目录、查询参数、百分号路径和大小写别名、清单本身及外部来源。读取别名 `/` 提供 `/index.html`。每个明确创建的 document 只消费一次准确入口导航资格；reload、后退前进、JS 导航和任意 query／fragment 不能越过实际关闭流程重建页面。CSP 拒绝网络及 frame；实际 WebKit 上的导航、module／字体／worker 行为仍须测试，不以政策源码代替运行结果。

WebKit XCTest 直接创建真实 WKWebView，经实际脚本消息验证准确原始字节往返、坏 envelope／旧代次拒绝、导航拒绝后原页面保留，以及已接受 Host 工作在页面退役后继续完成。晚回包先在旧 DOM 仍可观察时必须实际收到 `retiredSurface`；另验新文档不接旧结果，不能用销毁旧 Promise 的上下文代替交付拒绝。子 frame 负例必须实际收到 `invalidOrigin`，CSP 负例必须观察 `connect-src` 违规事件，不能用网络失败或 iframe 没创建来冒充对应分支通过。fixture Host 仅记录字节，不执行或证明 Core 业务。每个 WebKit 回调与等待均有期限；上述后续 CI 已执行这些有界用例，完整应用与 Simulator 运行仍待接通和验收。

真实 WKWebView 夹具使用当前测试拥有的 AppKit 或 UIKit 窗口。页面启动、桥接回执和独立回调分别在各自期限内观察，超时由对应的测试路径处理。源码检查验证文件、构建资格及运行器所有权约束。

## 验证入口

```text
python scripts/apple.py check
python scripts/apple.py build --state-root <绝对独占输出目录> --developer-dir /Applications/Xcode_16.4.app/Contents/Developer
python scripts/apple.py build --state-root <绝对独占输出目录> --developer-dir /Applications/Xcode_16.4.app/Contents/Developer --run-simulator-tests
```

`check` 核源库存并运行纯构建脚本单测，不执行 Apple 工具。`build` 必须在真实 macOS 上使用已安装的明确 Xcode；保存系统、架构、Xcode、SDK 和 Swift 版本，然后实际执行 macOS Swift／WebKit 单测和通用 iOS Simulator SDK 编译。只有指定 `--run-simulator-tests` 时才核验已安装的 Simulator runtime 清单。源码冻结到本次输入目录，SwiftPM 的 `.swiftpm` 状态不写回检出。默认构建不下载 SDK、不接受许可、不改全局 Xcode 选择、不启动已有 Simulator，也不签名或发布。每个子命令有期限，仅停止本次独占 process group，保存原日志、源与产物摘要。构建和单测不表示 Simulator 产品运行或安装验收。

产物角色单独固定在本次 `roles/`：实际 macOS XCTest bundle 的 Mach-O 可执行文件、宿主可重定位对象和通用 iOS Simulator 宿主对象。各角色记录原路径、长度、SHA-256、magic、实际 `file`／`lipo`／`otool` 观察；缺失或歧义拒绝完成构建。编译失败也保留已存在的角色和原失败。测试 bundle 单个二进制只用于独立字节核验，不冒充可独立安装的应用或完整测试包；编译中间文件数量不证明产品角色。

`--run-simulator-tests` 是默认关闭的额外 OS 机制步骤。它按实测 Mac 架构核验已安装的 iOS 18.5 runtime 与 iPhone 16 类型，从明确选择的 Xcode 解析实际工具，并使用本次唯一 UUID 名称创建一次设备；原清单中已有的 UDID 不能接管。创建原回执先保存，再校原 UDID／名称／类型／runtime，创建后只按准确 UDID 查询设备状态，启动和测试继续使用同一 UDID。若先前核验的设备遇到超时，仍可对它发起关机，并须重新观察准确的 Shutdown 回执。创建结果未知时仅沿原唯一 tuple 查询，不重新创建或猜现有设备。

启动完成最多等 540 秒，启动后设备清单最多 90 秒，实际 iOS XCTest 最多 600 秒，shutdown 最多 60 秒；结束必须重新观察原 tuple 的 `Shutdown`。失败或未知不标清理成功，不 erase、全局关闭、下载 runtime、接受许可、设置 team 或签名补救。额外步骤编译并运行当前 Swift／WebKit 用例，iOS 分支使用实际 UIKit XCTest runner，不能 skip 或用零项替代。原 `.xcresult` 有界归档及实际 iOS 测试 bundle 二进制也固定到 `roles/`。通过需要实际执行全部计划用例、读取准确设备及 runtime 版本构建和架构的原 `.xcresult`、确认测试可执行文件架构匹配，并回读设备关机。iOS 18.5 的 WebKit overlay 仅作用于该 XCTest runner，保留 iOS 16 部署下限。[此前隔离试验](https://github.com/ZHYX91/weftext/actions/runs/43758683824) 的 15 项 iOS 用例有 14 项通过，余下一项停在可信入口加载。验收范围是记录中 Simulator 的宿主库机制。

`bd03b76` 在 iPhone 16 模拟器的 iOS 18.5（22F77，x86_64）通过了全部 18 项 XCTest，原设备的关机状态也已读回。macOS 宿主同轮通过全部 18 项。更早的 `46f13a6` 已启动原设备，因启动后的清单查询超时而未进入 XCTest。 [通过记录](https://github.com/ZHYX91/weftext/actions/runs/46962348460) · [原超时](https://github.com/ZHYX91/weftext/actions/runs/46957808881)

[iOS Simulator 宿主运行工作流](../.github/workflows/apple-simulator.yml) 使用 `macos-15-intel` 上已安装的 Xcode 26.3。工作流进入默认分支后可针对相应 ref 手动执行。在此之前，显式推送准确候选提交到 `test/apple-simulator-*` 可在合并前触发同一任务。任务保留各自的 Apple 工具、运行测试及关机回执。

选择 `settled_profile_probe` 或使用 `test/apple-simulator-linked-settled-*` 候选分支时，`apple.py build --run-simulator-tests --run-settled-profile-probe` 在同一台已核验的 iPhone 16 模拟器上安装独立运行夹具。夹具使用 UIKit、原 Swift 消息桥和实际 Rust App/Core。它通过本应用的 Application Support 只读描述符取得 APFS 租约，核对普通未核验资料库、目录不全和非空日志的拒绝，读取原 `Capabilities` 回包，并检查 Save 在解码前被拒、所有者排空及原租约可重取。运行回执保留原请求和回包，绑定实际 App 版本、请求、表面、安装程序、PID 和本次挑战值，并要求确认原进程退出和原设备关机。

独立候选 `7093e6a` 已在 Intel 模拟器通过早期同范围夹具。每次新候选有自身的原生回执。此入口验证已安装夹具中的只读业务调用。产品 WebView、作者写入、恢复、界面输入和真机安装仍各自验收。 [原模拟器记录](https://github.com/ZHYX91/weftext/actions/runs/47008582953)

运行 `python platforms/apple/HarnessTests/test_simulator.py` 可跨平台检查构建资格与所有权。这些检查覆盖命令选择、进程监管及 Simulator 原设备身份，无需启动 Apple 工具。

独立的 [Apple Rust 桥工作流](../.github/workflows/apple-rust-local-host.yml) 从准确检出编译真实的 `weftext-apple-local-host-ffi` 库及其 App 依赖。它用同一份源码生成嵌入前端，使用锁定的 Rust 工具链，并保留 macOS 13 和 iPhoneOS 16 的 arm64 可重定位对象、Rust 库及相应 SDK 和对象回执。它也在 macOS 上运行原 Rust 回调所有权单元测试。工作流进入默认分支后可以选择 ref 手动触发，合并前可显式推送到 `test/apple-rust-local-host-*`。此任务与 Swift／XCTest 和 Simulator 工作流独立。Swift 链接、获接纳的 Apple Core profile、应用或设备运行仍须分别验收。 [Rust Apple 目标](https://doc.rust-lang.org/rustc/platform-support/apple-ios.html)

显式选择 `swift_link_probe` 或推送到 `test/apple-rust-link-probe-*`，工作流会对两个 SDK 目标用同一个静态夹具链接原 Swift 源码及 Rust 桥／App。macOS 执行该夹具并须在创建 profile 前观察 Core 原始的 `controlledRootRequired` 拒绝。iPhoneOS 产物验证设备目标链接，保持未启动。单独选择 `sandbox_profile_probe` 或 `test/apple-sandbox-profile-*` 可增加一次可丢弃的临时签名 macOS bundle 试验。它对照 App Sandbox 签名前后对同一个合成文件的读取，再核验签名进程取得的只读 Application Support 描述符。原生描述符供后续 Apple profile 资格验证使用。获接纳的 Core profile、业务调用和已安装 iOS 的实际运行仍须分别验收。 [Apple App Sandbox 容器](https://developer.apple.com/documentation/security/protecting-user-data-with-app-sandbox)

2026-12-03，`0077489` 的临时签名 macOS bundle 用实际 Application Support 描述符验证原 APFS 读取租约，包括拒绝并发锁、读回准确字节和释放后重取。独立的 `2bfcf13` 将 Swift／Rust 链接夹具编译为 iPhone 模拟器目标，并装入原 iOS 18.5 iPhone 16。该次通过 25 项宿主测试，核对已装入的程序，观察到原 Core 在改动前拒绝未核验 profile，最后确认原 App 退出和原设备关机。该 App 使用模拟器目标；真机和产品 profile 各自验收。 [签名 macOS 读取租约](https://github.com/ZHYX91/weftext/actions/runs/46994634061) · [链接版 iPhone 模拟器](https://github.com/ZHYX91/weftext/actions/runs/46993827887)

2026-12-03，`2b97ca4` 的临时 App Sandbox bundle 把原只读 Application Support 描述符交给 NativeLocalHost 使用的同一个 Rust Core。夹具拒绝目录不完整的 profile、非空日志和独立的租约持有者。实际 Swift 桥只公开 Capabilities，返回原响应，并在解码请求体前拒绝 Save。原所有者排空后，夹具重新取得租约。该结果验证测试宿主上有界的 macOS 只读模式。 [签名 macOS 原运行](https://github.com/ZHYX91/weftext/actions/runs/47001232282)

### macOS 应用入口

[macOS 应用工作流](../.github/workflows/apple-macos-application.yml) 从同一份源码构建 AppKit bundle、Rust Core 和嵌入前端。显式推送 `test/apple-macos-app-*` 候选可在 arm64 macOS 上运行。工作流临时签名 App Sandbox 应用，再从原生入口打开。WebView 显示已结算只读资料库的 Core 原始 Capabilities 调用结果。验收还核对窗口打开时独立进程无法取得同一租约、正常退出及原所有者排空，以及重新启动后取得原租约。构建和运行回执分别保留。

关闭窗口、退出菜单和系统退出请求都走同一个 AppKit 退出入口。原 Core 在主线程以外排空。结果经 AppKit 的模态事件循环送达后，应用答复原退出请求。排空失败时，原所有者和应用继续保留。验收记录原进程收到关闭命令、进入关闭、调度并完成原生排空以及 AppKit 收到结果的各个阶段。 [AppKit 退出请求](https://developer.apple.com/documentation/appkit/nsapplication/terminatereply/terminatelater)

macOS App Sandbox 签名包含客户端出站能力，供系统 WebKit 初始化。应用页加载已验证的本地包，页面的 `connect-src 'none'` 拒绝出站请求。签名验收要求原 WebView 实际发出对应的策略拒绝事件，并核对沙箱拒绝读取外部测试文件。 [WebKit 能力检查](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/Shared/EntryPointUtilities/Cocoa/XPCService/XPCServiceEntryPoint.mm)

### iOS 应用入口

UIKit 入口从系统授予的 Application Support 目录打开同一种已结算资料库。无法打开合格的本机资料库时，窗口显示原因。资料库获接纳后，应用装载同批构建的 WebKit 资源，显示 iOS Core 原始 Capabilities 调用结果。关闭资料库会先撤销 WebKit 交付，再排空原所有者。[iOS Simulator 工作流](../.github/workflows/apple-simulator.yml) 可用 `ios_application` 或 `test/apple-simulator-product-*` 候选增跑这一检查。工作流保留宿主 XCTest 和已安装的链接夹具，再在同一台已核验设备上单独安装 UIKit 应用。验收回执须记录两个实际窗口、原导航和 Core 结果、租约拒绝、按钮关闭排空、原租约重取及原进程退出。真机安装和作者写入仍须分别验收。私有作者关闭失败时，原作业日志会在上传前记录验收阶段、按钮或后台触发、受限的关闭失败类别及原进程退出结果。原文件和原 ACK 继续由制品归档保全。

Darwin／iOS 写入及恢复资格、共同 Host C ABI、系统文件能力、macOS sandbox XPC frozen worker、iOS WebContent／Wasm Engine、应用生命周期与输入保全、通知及分发安装仍须验收。外部 picker 或 bookmark 授予具体文件能力。Core 单独核定物理文件身份和事务后端。保留原件，导入和导出使用原操作记录。未交付能力不显示为可用。

候选分支 `test/apple-simulator-product-author-*` 在既有 Simulator 作业中增加应用私有作者探针。已安装的 UIKit App 先完成已结算只读检查，再按同一 APFS 租约规则打开一份合成 Typst 原件。验收用 WebKit 编辑命令和已有保存按钮操作源码。UIKit 的关闭资料库按钮先核对原 Draft ACK，再撤销交付并排空 Core。探针核对已保存正文、原 APFS 对象及同号事务记录，再重启同一 App 读回未保存输入。两次运行都须释放原锁，之后按正式入口退场。该范围覆盖 Simulator 编辑，真机输入和生产作者另行验收。

候选分支 `test/apple-macos-app-author-*` 增加签名事务验收，范围是一份应用私有的普通 Typst 稿件和一个原 Save 操作。实际可见的 AppKit 窗口复用受限源码编辑面。探针使用 WebKit 编辑命令和既有保存按钮，核对资料库请求在解码前被拒，再从 AppKit 关窗入口取得原 Draft ACK。冷开前后核对原正文物理对象和提交记录，并在重开的编辑面读回后续未保存输入。回执单独记录 AppKit 激活与键窗口状态，物理键盘和 Cmd+Q 仍待验。常规 AppKit 与 UIKit 继续使用已结算只读入口。

## APFS 存储探针

```text
python scripts/apple.py probe-apfs --state-root <APFS 上全新的绝对目录> --developer-dir /Applications/Xcode_16.4.app/Contents/Developer
```

此探针需要真实 macOS、已安装的 Xcode，以及检出目录外、父目录已存在的新路径。它独占创建指定的私有目录，并在其中保留夹具、原始日志、源码及可执行文件摘要和结果。探针观察卷 UUID 与能力、同卷重命名前后的原生 64 位对象标识，以及另一进程对准确已发布路径的重开。它验证碰撞拒绝，观察符号链接、硬链接、不同拼写，以及文件或父目录被替换的情况。结果分别记录文件同步、完整文件同步和目录同步。通过仅覆盖该卷上的上述观察，实际断电恢复、Darwin Core 事务、iOS 和文件提供者须独立验收。

[macOS APFS 存储探针工作流](../.github/workflows/apple-apfs.yml) 使用 `macos-15` 和其已安装的 Xcode 16.4 验证准确提交。工作流进入默认分支后，可针对所选 ref 手动触发。合并前可显式推送准确候选提交到 `test/apple-apfs-*` 触发同一任务。APFS 和 iOS Simulator 任务串行执行。工作流以 tar 保留原夹具树，并独立保存日志和回执。

工作流还在原 APFS 夹具卷上运行一项仅用于测试的合成私有 profile 试点。它先把保留的输出目录和夹具目录与原生回执核对，只新建一个子目录，并核验原有效所有者、目录模式 `0700`、文件模式 `0600`、无扩展 ACL 及准确的相对位置身份。独立打开的同一锁对象描述符必须在原锁的最后一个描述符关闭前被非阻塞排他 `flock` 拒绝。试点验证 `renameatx_np` 的 `RENAME_EXCL` 保留已占用目标，并把原暂存对象和字节发布到未占用的名称。日志记录发布前暂存文件的 `fsync` 和 `F_FULLFSYNC`，以及发布后两次目录同步。共享作者目录、应用沙箱、同 UID 的其他进程和崩溃恢复均超出这些观察范围。[Darwin 锁实现](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/kern/kern_descrip.c#L5506) · [Apple 排他重命名能力](https://developer.apple.com/documentation/foundation/urlresourcekey/volumesupportsexclusiverenamingkey)

macOS enrollment 可从已获准的 APFS 目录描述符取得只读租约。它保留准确的同卷原 profile 子目录和原 `instance.lock` 打开文件描述，校验所有者、权限和扩展 ACL，并在有界读取准确文件名前后复核两处原位置。租约只协调遵循协议的所有者。Core 仍须独立核定原日志已结算，并接纳所读记录。

现有原生探针同时检查该私有 profile 下直属常规文件的写前资格。资格入口打开准确的现存文件，保留原字节。只有本机可写 APFS 卷的 64 位对象标识位和 `VOL_CAP_FMT_PATH_FROM_ID` 位均有效且置位，才返回可持久化的原父目录及文件身份。探针重新取得租约并重开原文件，再核对同字节替换对象无法通过原资格。 [Darwin 卷能力](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/sys/attr.h#L1850-L1885)

私有发布原语保持同一租约以及原父目录和暂存文件描述符。它先同步现存暂存文件，通过 `RENAME_EXCL` 发布到同一父目录的空闲名称，再同步父目录并复核原对象位置。它保留已占用的目标，无法确认已尝试的发布时报告结果未知。探针核对原暂存对象、已占用目标和替换父目录。产品保存和恢复仍须分别验收。 [Darwin 排他重命名](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/man/man2/rename.2#L1326-L1339) · [Darwin 完整同步](https://github.com/apple-oss-distributions/xnu/blob/main/bsd/man/man2/fcntl.2#L2601-L2624)

Core 的持久身份格式用 `darwinApfs` 标签保存经过资格核验的卷 UUID 和完整 64 位对象编号。面向 JSON 客户端的恢复信息把编号写成十进制字符串。Core 日志夹具在现有 APFS 探针的合成目录使用原分桶和编码发布普通 Save 的 Plan。重取租约后确认正文仍为前像且 commit 缺失，再通过原文件描述符调用共用正文写入逻辑，在 `F_FULLFSYNC` 同步后读回校验。重开确认原父目录、原文件、较短的新正文和仍缺失的 commit 后，夹具才发布同号 commit 并做最终重开核验。碰撞仍保留原记录。App 继续使用只读入口，生产 Save、草稿和完整恢复另行验收。

手动选择 `core_journal_probe` 或使用 `test/apple-apfs-core-*` 候选分支，会在原探针通过后运行这一条 Core 夹具。同一作业沿用原探针的目录和 Cargo target，保留 Core 日志与原夹具归档。普通 APFS 作业为 15 分钟，选中 Core 的作业上限为 45 分钟。

夹具用明确选定的只读资格把原 APFS 日志分桶交给 Core 的启动加载器。Core 按原号报告未决 Save，恢复检查先读到旧正文，正文同步重开后读到新正文。原 commit 发布并重开后，原号查询返回同一保存回执。夹具也验证同一读者拒绝写入恢复决议，生产 App 入口拒绝打开非空日志。

使用 `test/apple-apfs-core-author-*` 可单独选择合成作者夹具。它以同一原租约打开一份应用私有普通 Typst 文件，提交两次有序 Draft，再由 `Core::save_ordered` 发布 Plan、正文、观察记录和 commit。冷重开按原号核对回执与正文。替换 Draft 时，只有卷明确支持 `RENAME_SWAP` 才交换两个受核对对象，上一份保留在合成夹具的暂存名下。此入口只允许一份私有文件和一个指定操作号。生产 App 和受管库 Note 的作者入口继续各自验收。 [Apple 交换重命名能力](https://developer.apple.com/documentation/foundation/urlresourcevalues/volumesupportsswaprenaming)

```sh
WEFTEXT_APFS_PRIVATE_PROFILE_RUN="/原探针输出绝对目录" cargo test --locked -p weftext-core --features apple-settled-read --lib \
  journal::apple_private_tests::original_journal_plan_source_write_and_commit_survive_apfs_lease_reopen \
  -- --exact --ignored --nocapture
```

使用 `test/apple-apfs-core-native-author-*` 可单独选择 macOS 原生所有者探针。探针通过 `NativeLocalHost` 打开应用私有的普通 Typst 文件，核验原 Draft 和 Save 回执，以当前确认的输入关闭并排空所有者。冷重开在同一 APFS 身份下核对原提交号及其后保留的未保存 Draft。探针拒绝其他操作号、资料库入口和受管 Worker。正常 AppKit 和 UIKit profile 继续沿现有只读入口启动。 App crate 嵌入当前前端。直接运行原生所有者探针前，先执行 `npm --prefix app ci --ignore-scripts` 和 `npm --prefix app run build`。

```sh
WEFTEXT_APFS_PRIVATE_PROFILE_RUN="/原探针输出绝对目录" cargo test --locked -p weftext-app --features apple-private-author-probe --lib \
  local_service::native::tests::apple_private_author::apple_private_author_replies_close_and_reopen_under_the_original_lease \
  -- --exact --ignored --nocapture
```

依据：[WebKit 带回复消息](https://developer.apple.com/documentation/webkit/wkscriptmessagehandlerwithreply)、[页面来源](https://developer.apple.com/documentation/webkit/wkframeinfo)、[Apple 目录能力](https://developer.apple.com/documentation/uikit/providing-access-to-directories)、[Xcode 的 Swift package](https://developer.apple.com/documentation/xcode/creating-a-standalone-swift-package-with-xcode)。
