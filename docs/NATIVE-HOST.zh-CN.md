---
source_language: zh-CN
translation_status: source
---

[English](NATIVE-HOST.md)

# 本地原生业务传输

`weftext_app::local_service::native::NativeLocalHost` 从明确的产品状态目录取得实际本地 Core，使用与本地服务相同的 AppState、业务路由和严格请求解析。它独占原 Core，进程内发起业务，无需 TCP 侦听器。Windows HTTP 入口继续使用现有静态资源、地址、令牌与停止流程。其他平台仍需由各自后端先证明能打开本地 Core。

调用方是可信平台宿主。它用 `issue_surface` 取得 Rust 能力，并将其绑定到实际窗口、WebView、主文档与页面代次。只有平台核过实际来源和页面身份后，才提交这份能力与原始字节。暴露给页面的 owner／surface UUID 只用于关联，无法代替 Rust 能力。请求中的 `schemaVersion` 为 1，`requestId` 为规范小写 v4 UUID，`ownerId`、`ownerGeneration`、`surfaceId`、`surfaceEpoch` 必须与原绑定一致。其余字段为 `kind` 和 `bodyBase64`，后者是原业务正文的规范标准 base64。读取启动状态时正文为空。未知或重复外层字段、身份不符、非规范字节编码均拒绝。

当前接通固定 `capabilities`、`libraryInspect`、`libraryCreate`、`noteCreate`、`open`、`sessionRelease`、`save` 和 `operationStatus`。业务方法与地址从同一 Rust 操作登记表取得。输入无 URL、HTTP 方法、headers 或平台令牌。宿主先核已签发的页面能力与外层绑定，再解码正文。现有 `RequestJson` 在同一业务入口核对原 JSON，包括重复键。原生新建和保存请求必须在首个写入前带原业务 `operationId`。响应回显原身份，含原业务状态 `status`、`contentType` 与 `bodyBase64`。业务成功或拒绝都保留自己的状态和字节。

`sessionRelease` 接收待释放本机会话的准确 `sessionId`，并回执同一 ID。它释放 Core 会话和 App 缓存投影。已保存原稿、持久 Draft 和操作事实继续保留。平台关闭作者输入时，仍须单独冻结输入并核验保稿。

完整编码输入与回复的上限分别为 96 MiB、256 MiB。owner 限制在途请求数、合计输入字节和未释放的编码回包。业务处理仍按各入口自己的预算运行。原请求和回复释放后，才可复用传输 `requestId`。丢失已接纳请求的回包时，继续按正文内原操作 ID 核验。回包超限记 `resultUnknown`，不能作为发起另一操作的依据。

页面退役只停止该页面新请求及回包交付。已接纳的业务在打开 Host 时使用的原 Tokio runtime 中继续。应用须持有该 runtime 直到排空。关闭接纳后可排空本 owner 已接纳的请求及登记的后续工作。此时原 Core 仍归该 owner，排空不会授予保稿关闭资格。联接 [Apple](APPLE.zh-CN.md) 和 [Android](ANDROID.zh-CN.md) 的实际平台页面仍须接齐持久文件后端、worker、输入冻结与 Core 保稿核验。

## Linux 受控本地业务

可信组装入口可显式调用 `NativeLocalHost::open_controlled`，提供准确管理员 enrollment、私有 profile 和 worker policy。调用与受控服务共用真实 service UID、根目录 writer 租约和已封存的 broker 映像。它启用 `render`，复用本地 `/api/render`、Core 冻结输入和原终态回执。启动状态将普通文件入口标为不可用。

受控原生窗口的握手与业务分发还共用六项固定 POST 调用。`draftPersist` 沿用原会话、Base 和有序输入回执。`draftResume` 只接纳该会话实际打开的恢复稿见证。`editorSnapshot` 与 `embeddedQueryDiscover` 分别返回同一源码及序号对应的编辑映射与内嵌 Query 位置。`queryDefinitionPending` 只为原会话的纳管笔记核对已有定义保留，供普通保存使用。`operationSettle` 只接纳此宿主已有作用入口的 `save`、`newNode` 和 `createLibrary` 结算。首次为未知 ID 写入结算决定时，Core 记录原操作类型和正文摘要。已有操作按原 ID 返回既有事实。原生清单仍不含 Query 执行、取消或定义编辑。其他本地原生宿主保持各自原有清单。

GitHub 受控部署作业先核只读 Hosted 操作和原 Hosted 服务关闭，再在同一 profile 和 broker 上运行进程内本地试点。试点打开原登记稿、渲染准确合成文本，并拒绝并发 writer 及根外普通文件。试点释放已渲染的会话，确认旧 ID 的 Render 和重新附接 Open 均返回错误且无作者内容。新会话打开同一保存字节并由 broker 完成渲染。随后用新会话和显式操作 ID 提交一次原生 Save，接纳后退役页面并放弃回包。排空并释放 Core 后，重开原登记 profile，按原 ID 读取已提交回执，核验笔记和保留历史的准确保存字节。接纳合成稿时的保存和这次原生保存各保留一份。试点只发起一次 Save。监管进程独立核对预期正文摘要，并验证 broker 和 cgroup 收尾。组装入口还会读取同一封存静态资产。

GTK4/WebKitGTK 仍须证明实际窗口中来自原已提交文档、主 frame 和当前代次的消息，以及 WebKit 进程隔离和保稿关闭。WebKitGTK 通用消息回复信号只公开值与回复对象，窗口当前 URL 不能提供发送 frame 的独立证明。[WebKitGTK 消息入口源码](https://github.com/WebKit/WebKit/blob/main/Source/WebKit/UIProcess/API/glib/WebKitUserContentManager.cpp)

## 冻结编译

`weftext_app::frozen_worker::run` 是各平台隔离 Engine worker 的 App 入口。外部 owner 选定 Render 或 Notes 角色，再提交原冻结字节。Render 执行流式与分页渲染和批量 Query 产品，Notes 执行核对原依赖的笔记编辑。worker 使用冻结文件和随产品内嵌的字体。输入上限为 96 MiB，写入上限为 24 MiB。

调用方负责实际隔离和原 worker 终态核验。入口返回错误时，已写出的部分字节不可当作回复。原 Render 类型化失败只在输出前写入，Notes 沿用原失败合同。Windows 和受控 Linux 服务继续沿各自原进程监管流程运行同一实现。

[版本化 C ABI 头文件](../crates/weftext-frozen-worker-ffi/include/weftext_frozen_worker_v1.h) 供原生隔离进程适配器调用此执行入口。调用方在同步调用期间持有可读且不可变的冻结输入。输出片段仅在对应回调内借用，worker 不保留回调或其上下文。ABI 返回非零时舍弃已收集字节。正常交付仍须调用方核对原任务和进程终态。[Android](ANDROID.zh-CN.md) 通过一个登记的 JNI 方法把 ABI 接入隔离 Service。Apple XPC 和 iOS worker 仍须各自完成实质隔离和构建核验。
