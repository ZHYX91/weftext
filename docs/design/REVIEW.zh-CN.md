---
source_language: zh-CN
translation_status: source
---

[English](REVIEW.md)

# 最终设计接受与证据边界

本文件保留固定基线最终裁决与后续修订边界；旧轮次全文和 CI 链接属于归档仓库。数字 7 保留原节号，便于准确定位。必要的有限实验随 [examples](examples/) 和 [probes](probes/) 保留。§7 的固定设计接受与 §8 的 2026-10-13 有界修订是历史证据，其中未实现／未运行的描述仅对应当时基线和轮次；当前实现、实际支持及未验范围见 [MVP](../MVP.zh-CN.md)／[ROADMAP](../ROADMAP.zh-CN.md)。后续切片按实际影响验证，不把旧设计接受升级为当前产品验收或另一次全局技术审查结论，也不据此宣称整版或全架构已实现。下列历史技术裁决与证据边界保持原文。

## 7. f951 独立全局终审：设计接受

2026-10-13，独立全局终审接受固定技术基线 `f9512f05f86311ea685d5e8d213784ac0d416324`，结论为 **ACCEPT / accepted-design-not-implemented**，该固定基线当时未解决的设计阻塞为 **0**。同一非作者审查链结合已完成的 cdb 全局审查、f456 修订复核和本轮 f951 修复复核，给出整套设计裁决，并非仅对九文件差量的有界通过。完整裁决和实际证据包已收取、阅读与核验。

| 对象 | 最终设计处置 |
| --- | --- |
| TYPST-GLOBAL-CDB-P2-01：期间及相关字段的年/月精度 | 原独立 CLOSED 保持 |
| TYPST-GLOBAL-CDB-P2-02：一般人物关系的预设/自定义分类 | 原独立 CLOSED 保持 |
| 中文默认支持：REQUIREMENTS §5.5、EDITOR §8.6/CJK01–08 | 设计接受保持；产品场景未运行 |
| TYPST-GLOBAL-F456-P2-01：开放范围绕过跨输入时间域检查 | 固定 f951 独立设计 CLOSED |
| 本轮新增 P0/P1/P2 | 未发现 |

最后一项关闭的依据是调用级共同时间基准：全部获权输入、有限端点和必要 provider 先取得资格，再解释无界与三值合取。资格不要求有限端点完全排序；同历法/版本的年、月、完整日混精度开放范围仍可正常使用，跨历法完整日正例保留。civil/instant 混域及粗精度跨历法/版本不能被其他比较的 true/false 洗成成功。During、duration、exact recurrence 和外层 Query 正常短路的原边界保持，没有新增作者参数或第二事实权威。

独立 Sol 复核在固定 f951 给出有界 PASS、该项 CLOSED、无新增发现；完整报告已阅读。随后原独立 Pro 完成上述全局接受。两者均未担任所审修复的作者；作者复跑仍按原身份记录。

| 实际验证 | 结果与限制 |
| --- | --- |
| Pro：配置/路径/设计 ABI、有限模型、原独立脚本不改期望、本轮根因家族检查 | 31/31、96/96、70/70、160/160 通过；最后一组包含参数换序和边界组合，不是160种产品功能 |
| 独立 Sol：同一固定基线的配置、模型、原反例及追加边界 | 31、96、70、8、15项分别通过；不计作 Pro 自己的运行 |
| 协调者证据核验 | 证据包162条源引用与固定 Git 原文一致；在独立原字节模型/schema副本运行 Pro 原160项脚本，160/160通过；引用一致仅证明定位与材料身份 |
| 固定 f951 文档 CI | Design documents 38339403259 成功：419份文档、inputs、D3与三组指定检查器测试；S49及inputs保护保持 |
| 固定 f951 源码 CI | 38339403265 六个非UI job成功；UI在既有npm audit三项high依赖报告处失败，后续UI步骤未运行；不声称源码CI全绿 |

全局接受覆盖当前协调的 SOURCE/CORE/EDITOR/FEATURES 与 INTEGRATION：原生源与集中类型、丰富业务数据、五档视图、标题/副标题/逐标题同行及 Word 语义、文件与恢复/同步/授权、Query一致性、Html最终消费树的流式路线与Paged打印、链接、独立JSON批注、模板/转换/内网交付、Agent/费用及中文默认。原21项损害按当前方案的实际独立审查处理，不机械继承历史CLOSED；也不扩大为已全文审过所有历史协议。

接受的是可指导重构的设计。正式Rust provider/CEL、Core事务与平台故障保证、Server、生产Html来源桥及逆向编辑、IME/AT、CJK字体交付、Word/WPS/LibreOffice、XLSX往返、内网撤权与性能验收仍须实现和实测。未改的23个原生编译例和三个probes没有在本轮重复运行，既有证据范围保持。按INTEGRATION的纵向切片定版实际接口、持久格式、后端能力和运行环境；这些产品责任不另冒充本次未关闭的设计发现。

本节及同期入口同步只记录最终处置和当前状态，不改变被接受的算法、schema、模型或验收oracle。固定 f951 是技术审查基线；后续仅记录状态的提交不冒称为另一次技术全审。接受时的历史 PR 仍为 Draft；当时未合并、未发布、未开始产品实现。

## 8. 2026-10-13 有界修订与实施证据

用户授权执行从零复审后的修订。当前正文已补 `A/A.typ` 与普通文件/不管理边界、RQ26 库外编辑、RQ27 Agent 使用链和出站授权；修正 CEL 布尔/错误吸收规则，明确 pinned Query 复制保原历史目标；内建签名只由受信注册源展开，保全部业务类型。SourceSchemaBasis 保留；编译器适配和 DOCX 后端以小型实际比较收窄自建范围。

§7 的独立接受只适用于其固定旧基线，不自动覆盖本节修订；本节不是新的 Pro 全局接受。新增设计要求见 INTEGRATION §5。文档、配置与有限模型检查只证明各自范围；真实编辑原型见 [editor-loop](probes/editor-loop/README.zh-CN.md)，CEL 对照见 [cel-semantics](probes/cel-semantics/README.zh-CN.md)。各 README 记录实际结果与未运行项，产品、平台故障、真实 OS IME 和 Office 验收仍分别履行。

### LibreOffice Writer 往返检查

可选 Rust 测试 `libreoffice_round_trip_reimports_comment_and_pending_text_changes` 编译普通笔记，使用生产 DOCX 写入器导出批注和修订替换，在无界面的 Writer 中打开并另存，再通过 WefText 导入和渲染。实测 LibreOfficeDev 26.8.0.0.alpha0 保留原正文、批注及其作者。重新导入后，待处理的删除精确覆盖 `Original`，插入的 `Revised` 位于已保存文档所示的替换边界。两条修订均保留作者，锚点的 UTF-8 和 UTF-16 位置与原文一致。将 Writer 加入 PATH 或设置 `WEFTEXT_SOFFICE` 指向可执行文件，然后运行 `cargo test -p weftext-export --lib libreoffice_round_trip -- --ignored`。此项覆盖 Writer 中上述文本与批注场景。

在已安装 Microsoft Word 的 Windows 交互会话中，可运行 `cargo test -p weftext-export --lib microsoft_word_round_trip -- --ignored`。该测试在独立 Word 实例中另存并重开临时文档，读取批注及修订数量，再通过同一 WefText 导入器核对作者、批注、原正文和待处理增删。当前候选仍待桌面 Word 实测。
