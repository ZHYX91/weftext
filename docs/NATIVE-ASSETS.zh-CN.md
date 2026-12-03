---
source_language: zh-CN
translation_status: source
---

[English](NATIVE-ASSETS.md)

# 原生 WebView 资源

原生宿主从同一份不可变产品资源包读取本机页面和静态资源。 `weftext_app::native_assets::NativeAssetPack` 使用现有本地 App 已嵌入的同次 Vite 构建与 Engine 实际交付字节。包里包括 `/index.html`、Vite 平铺的 `/assets/` 目录，以及 Engine 的原生和浏览器字体清单声明的准确 `/fonts/` 成员和随附通知。索引沿用 Engine 清单中的字体长度和摘要。Rust 读取端在首次交付该字体时校验字节。完整暂存在创建输出目录前核对全部字体。本地 HTTP App 和原生资源包共用 Engine 字体／通知查找和 MIME 类型。Vite 的 `.mjs` worker 在原生资源包中使用明确的 JavaScript MIME 类型。

## 构建和读取

在编译 App 的同一检出先构建锁定的前端，再启用仅供构建使用的工具暂存准确字节。输出使用构建所有者目录下的新目录。

```sh
npm --prefix app ci --ignore-scripts
npm --prefix app run build
cargo run --release --locked -p weftext-app --features native-asset-tool --bin weftext-native-assets -- <新输出目录>
```

工具运行时无需输入或源码路径。它先写静态文件，再写 `manifest.json`，成功时输出该清单的 SHA-256。原生打包输入须保留这一摘要及对应检出和产品构建证据。打包时核对被选成员的长度、摘要，严格采用已记录成员。清单记录 schema 版本、产品版本、准确入口、明确别名、限制性的 CSP，以及按路径列出的 `mediaType`、`byteLength` 和 `sha256`。Rust 读取入口也可直接给原生适配器提供同一份清单和借用的静态成员字节，免去一次暂存复制。

唯一读取别名是从 `/` 到 `/index.html`。原生窗口只给预定的准确 `/index.html` URL 开通顶层导航。适配器继续独立核对 scheme、实际 origin、请求方法、导航和 frame。只交付清单中完全匹配的路径，使用记录的类型和固定限制策略。编码路径、大小写变体、查询或片段、其他文档和构建清单都没有资源条目。静态资源读取不会访问作者目录或开放通用 HTTP 转发。

宿主继续拒绝网络连接、frame、表单、对象和 base URI 变更。允许同源脚本、样式、字体，本地或内联图片，以及同源或 Blob worker，包含真正随包交付的 PDF worker。保留 `nosniff` 和现有页面所有权检查。各平台还须验证脚本、样式、worker 和字体实际从 origin 根路径加载。资源构建成功建立本次字节清单。原生 WebView 运行及[业务传输](NATIVE-HOST.zh-CN.md)分别验收。

## Android 打包

把选定成员和 `manifest.json` 放入 APK 的 `assets/weftext/` 根目录。由原生应用组装入口通过 `NativeSurfaceHost.nativeAssetManifestSha256` 提供原构建固定的摘要。读取端先按摘要核对有上限的清单。每次请求只打开一次对应的 APK 成员，分块核对完整 SHA-256 和长度，再将同一个 `AssetInputStream` 回卷交给 WebView。无法回卷、与清单不符，或超出准确 origin 和路径的资源返回阻止响应。字体随请求读取。主文档只能使用宿主原先明确发起的加载，入口字节核验通过后才启用消息桥。应用所有者通过 `NativeSurfaceHost.opened` 签发真实 Rust 页面能力，分别提供该能力的绑定和可用调用合同。Android 宿主核对两份绑定和原 Android 代次完全匹配。AndroidX 文档起始脚本负责在原主文档冻结准确合同。已核验入口加载完成后，原有 `weftext-native-surface` 事件以 `detail.localContract` 发布冻结合同，并带原随机消息对象和 Android 代次。原 Rust 所有者继续负责授权和执行。实际 Android 真机或模拟器上的包内资源与消息桥加载另行验收。

平台所有者与验收范围见 [Apple](APPLE.zh-CN.md) 和 [Android](ANDROID.zh-CN.md)。
