---
source_language: zh-CN
---

[English](README.md)

# Linux 受控 GTK 桌面候选

查看器通过现有受控登记、私有 profile 与 worker 策略打开一篇管理笔记。Rust 通过 `NativeLocalHost::open_controlled` 在进程内启动原 App／Core，取得同一份写入租约，并由 `NativeAssetPack` 提供实际嵌入前端。启动验收要求原服务身份和该身份拥有的合格图形会话。现有服务与查看器不能同时持有同一个 profile。

GTK 窗口加载 `weftext-bundle://app/index.html`。WebProcess 扩展绑定实际原生主帧、App 窗口与文档代际。默认查看器以阅读模式打开笔记，可以查看只读源码，写入请求由 Rust 拒绝。关窗时适配层停止接收新交付，并等待原 Rust 宿主排空。

在命令行末尾追加 `--draft-author` 可为已核验的初始受管笔记打开受控 Draft 编辑窗口。源码编辑和重开使用常规 Core Draft。Ctrl+S 持久化当前草稿，收到匹配的 Core 回执后显示成功。关闭须取得原 Draft 确认，冻结实际编辑器，并由 Rust 复核及退役会话后才关闭 GTK 窗口。无法确认时编辑器保持打开。托管 Ubuntu 已实测无改动关闭、编辑后关闭和重开，恢复获得的草稿字节一致。[GTK Draft 验收](https://github.com/ZHYX91/weftext/actions/runs/46999964615)

已核验的作者窗口可通过 **界面语言** 在简体中文和英语之间切换。原登记 profile 保留已确认的选择，重开时读回。语言选择与 Typst 文档和草稿独立。只读查看器和进入编辑器前的原生恢复窗口各有自己的界面。`draft`、`managed-save`、`installed` 的资格入口会在原作者字节核验中检查语言切换和重开。这些结果须在同一候选的 GTK 实际运行中取得。

受控启动方掌握笔记的真实资料库与节点身份时，可使用 `--draft-author --managed-note WORKSPACE_UUID NODE_UUID` 检查该笔记的原保存操作。两项身份必须是原登记笔记的规范 UUID。原保存操作处于待恢复状态时，先显示 GTK 恢复窗口，其中可对照只读的操作前内容与计划内容。只有当前文件核实为其中一个原始状态时，窗口才提供「保留当前文件」。原操作进入终态后，选择「打开编辑器」会复核同一篇笔记，并继续使用原 App/Core。当前状态无法核实或出现其他修改时，可以刷新恢复记录或关闭窗口。

受管窗口通过核验后，Ctrl+S 提交作者原件保存。交付结果不明时按原操作 ID 核对。托管 Ubuntu 实测了正常保存和重开同一物理文件，也在真实保存中断后从原生恢复窗口进入编辑器。验收范围为一篇已登记笔记。真实输入法和辅助技术单独验收。[GTK 保存](https://github.com/ZHYX91/weftext/actions/runs/47005164066) · [GTK 恢复](https://github.com/ZHYX91/weftext/actions/runs/47006697455)

已受控部署可从同一已登记根下指定一个个人目录。用原服务身份和合格图形会话运行：

```bash
weftext-gtk-viewer /absolute/controlled/personal-profile /absolute/enrollment.json /absolute/broker-policy.json --personal-library
```

该入口在个人目录下使用并列的 `core/` 和 `library/`。首次启动通过一笔 Core 创建事务写入资料库和普通 Typst 首页 `library/library.typ`。重开沿原创建记录和同一物理首页进入作者窗。中断的创建仅在原计划获准继续时结算，遇到外来占用时保留已有文件。首页若有待恢复的 Save，先走上述原生恢复窗口。启动仍需实际登记及 broker。普通 Linux 用户的默认家目录写入尚无合格后端。

在装有 GTK4／WebKitGTK 6 开发库的 Linux 候选构建机上，运行 `bash platforms/linux/desktop/build.sh /absolute/new-build-output`。在服务身份自己的图形会话中启动生成的 `weftext-gtk-viewer`，依次传入 profile、登记、worker 策略、管理笔记和知识库根目录的绝对路径。WebProcess 扩展应放在可执行文件同级的 `web-process-extensions` 目录。本入口生成可验收的查看器候选。分发和目标图形环境需要各自的验收。

## 从同一版本复跑托管验收

在原仓库的 [Linux controlled service acceptance](../../../.github/workflows/linux-controlled-service.yml) 手动运行中，选择默认分支，填写其当前完整的已审提交 SHA，并用 `gtk_scope` 选择 `viewer`、`draft`、`managed-save` 或 `installed`。验收在 GitHub 托管的 Ubuntu 24.04 临时 VM 上，从同一检出构建产品及其夹具，先核对受控服务，再核对选定的 GTK 路径。默认值 `none` 运行常规受控服务和进程内原生验收。

- `viewer` 核对管理 Typst 的真实投影、broker 渲染、拒绝直接写入和根外打开，以及外部导航拒绝。首次打开和重开使用服务 UID 原来拥有的独立显示会话。
- `draft` 核对关闭和重开后一篇管理笔记的精确草稿，逐字保全作者原件。
- `managed-save` 核对一次正常源码保存、以相同字节重开，以及作者原件的物理身份。
- `installed` 构建一份 release Debian 包，核对归档、apt 安装、dpkg 文件归属和实际载荷摘要。默认查看、个人资料库首启和既有受管保存共用这次安装、登记和 broker，各自使用独立的图形会话。个人资料库使用新建的合成 profile，独立复核唯一创建事务、真实 Ctrl+S、原文件身份及准确重开字节。原进程退出后复核已安装载荷的摘要，卸载测试包，保留包、构建回执和验收证据。

工作流保留原显示进程身份及退出、GTK 进程树、broker 与 worker 委托回收等回执。真实中断后的原保存恢复沿用上面单列的候选证据。

## Ubuntu 24.04 Debian 候选包

在 Ubuntu 24.04 上，以普通用户从指定提交的干净检出构建。构建机需要 Python 3.11 或更新版本、`dpkg-dev`、C 编译器、`pkg-config`、`libgtk-4-dev`（GTK ≥ 4.14）、`libwebkitgtk-6.0-dev`（WebKitGTK ≥ 2.48），以及项目的 Node.js 和 Rust 工具链。为输出指定源码树外尚不存在的绝对路径。

```bash
commit="$(git rev-parse HEAD)"
python3 platforms/linux/desktop/package.py build /absolute/new-package-output --commit "$commit"
python3 platforms/linux/desktop/package.py check /absolute/new-package-output --commit "$commit"
```

候选包使用 release 构建的实际内嵌前端、GTK 程序及同级 WebProcess 扩展，并通过 apt 声明系统运行库依赖。构建在核对包内容、权限、属主和摘要后写入 `PACKAGE.json`，记录 Git 提交和树、锁文件、前端产物、工具和构建库版本，以及载荷和包的 SHA-256。可一起保留 `.deb` 和回执，在安装前独立执行 `check`。

在受控目标环境中，用 `sudo apt install /absolute/path/to/candidate.deb` 安装。安装提供 `/usr/bin/weftext-gtk-viewer`，原服务身份可在其合格图形会话里按上文传入相同的路径及可选 `--draft-author`。包只安装程序、扩展、命令链接和许可文本。受控 enrollment、私有 profile、worker broker、合格图形会话由现有部署负责。包内容核验、目标环境安装与图形验收、正式发布各有独立结论。

apt 需要现有或可获取的系统依赖，离线机器须另行提供准确的依赖包。托管安装验收使用已安装构建依赖的 VM。清洁系统的依赖补装、离线交付和升级仍需独立证据。

2026-12-03，Ubuntu 24.04 amd64 的 `077c8e3` 候选使用与 `83cf4c6` 一致的产品文件，通过原包读回、apt 安装和 dpkg 文件归属核对。原服务身份启动安装后的默认查看器，并通过 Alt+F4 正常关闭。原稿和库外对照文件逐字保全，原显示和 worker 进程均已退出，测试包已卸载。[当前 Ubuntu 安装包与查看器](https://github.com/ZHYX91/weftext/actions/runs/47005984746)
