---
source_language: zh-CN
---

[English](README.md)

# Linux 受控 GTK 查看器候选

查看器通过现有受控登记、私有 profile 与 worker 策略打开一篇管理笔记。Rust 通过 `NativeLocalHost::open_controlled` 在进程内启动原 App／Core，取得同一份写入租约，并由 `NativeAssetPack` 提供实际嵌入前端。启动验收要求原服务身份和该身份拥有的合格图形会话。现有服务与查看器不能同时持有同一个 profile。

GTK 窗口加载 `weftext-bundle://app/index.html`。WebProcess 扩展绑定实际原生主帧、App 窗口与文档代际。默认查看器以阅读模式打开笔记，可以查看只读源码，写入请求由 Rust 拒绝。关窗时适配层停止接收新交付，并等待原 Rust 宿主排空。

在命令行末尾追加 `--draft-author` 可为已核验的初始受管笔记打开受控 Draft 编辑窗口。源码编辑和重开使用常规 Core Draft。Ctrl+S 持久化当前草稿，收到匹配的 Core 回执后显示成功。关闭须取得原 Draft 确认，冻结实际编辑器，并由 Rust 复核及退役会话后才关闭 GTK 窗口。无法确认时编辑器保持打开。此模式只处理一篇笔记，未开放作者原件保存或库文件变更。仍需在目标环境验收原生输入和窗口流程。

在装有 GTK4／WebKitGTK 6 开发库的 Linux 候选构建机上，运行 `bash platforms/linux/desktop/build.sh /absolute/new-build-output`。在服务身份自己的图形会话中启动生成的 `weftext-gtk-viewer`，依次传入 profile、登记、worker 策略、管理笔记和知识库根目录的绝对路径。WebProcess 扩展应放在可执行文件同级的 `web-process-extensions` 目录。本入口生成可验收的查看器候选。分发和目标图形环境需要各自的验收。

托管测试分支用 `--qualification` 构建资格验证程序。它的 WebView 必须显示实际的管理 Typst 投影，并通过原生端口回读种子摘要和 broker 渲染结果。验证还直接确认原生写入拒绝、根目录外 Open 拒绝和外部导航拒绝。原服务 UID 分别使用独立持有的显示会话，执行首次打开及重开。监督进程核对两份源码摘要，以及 GTK 进程、worker cgroup 和原 broker 的退出回执。
