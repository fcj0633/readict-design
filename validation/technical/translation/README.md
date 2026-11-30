# M07 翻译组件选型：真实 API 技术验证设计

- 设计基线：0.1；日期：2026-11-30。原设计内容保留，实际执行结果见 [M07-V01 报告](REPORT.md) 及其独立证据目录；不代表正式 M07 已实现或选型已获批准。

> 2026-11-30 执行更正：原默认端点 `alimt.cn-hangzhou.aliyuncs.com` 无法解析，已依据[官方 SDK 示例](https://help.aliyun.com/zh/machine-translation/developer-reference/java-sdk)更正为 `mt.cn-hangzhou.aliyuncs.com`，首次失败证据保留。本轮用户明确取消人工复核，采用 Codex 匿名单一 AI 评分，覆盖下文第7节的人工复核安排；不能视为独立人工评价。实现和复现入口见文末第12节。
- 独立验证任务：M07-V01（选型验证），不是 M07 正式功能实现，不替代最终 M07-01～05。
- 输入基线：readict-design 9c21179f83a2084dc8d006a71761303d0a47a88b；[模块计划 M07](../../../docs/technical/implementation/Readict-V1.1-模块化开发计划.md#m07-腾讯云主动翻译)、[系统设计第10章](../../../docs/technical/architecture/Readict-V1.1-系统技术设计.md#10-主动异步翻译)、[CR-0006](../../../docs/requirements/changes/CR-0006-查词卡片与单词收藏规则调整.md)。
- 用户已报告阿里云机器翻译、百炼、腾讯云 TokenHub 的环境变量配置完成；此前千问 PowerShell 请求出现 HTTPS 基础连接关闭。凭据存在不等于实际授权或连通性通过，本次文档不读取密钥、不执行真实调用。
- 目标：以最低验证成本选择一个适合 Readict 英文原版书单句主动英译中的正式供应商。比较一种通用机器翻译、两种翻译专项模型；不预设大模型更优，不为实验改动 readict-app、启动 Spring Boot 或新增 MySQL 表。
- 当前旧 ADR/模块计划仍以 TMT 为目标。本实验仅比较候选，完成后另行提交选型结论与必要 ADR/需求修订，不提前改写旧历史决策。

## 1. 业务目标与候选

Readict 已具备本地 COL 查词、真实原句与单词附属例句。M07 主要解决读者不理解整句话时的主动翻译，要求响应快、原意完整、中文自然、输出干净。暂不验证整书翻译、语法分析、AI 词义消歧、多模型自动路由、提示词工程、流式 UX 或大规模并发。

| 标识 | 组件 | 接口/模型 | 为什么测试 |
| --- | --- | --- | --- |
| alimt | 阿里云机器翻译通用版 | alimt 2018-10-12 TranslateGeneral | 成熟通用机器翻译 API 基准；源字符计费 |
| qwen | 阿里云百炼 | qwen-mt-flash | 轻量翻译专项模型；比较质量与响应速度 |
| hunyuan | 腾讯云 TokenHub | hy-mt3-pro | 高质量翻译专项模型；考查长句、文学表达 |

统一输入为当前英文句子，输出简体中文；本轮不发送前后文、术语库、参考译文、解释提示、书名、用户标识或原文位置。全部使用单句、非流式真实请求，尽量模拟阅读器最终等待完整译文的体验。

## 2. 实验目录、环境与凭据

在现有目录下开展独立轻量实验（下列 benchmark.py、providers、requirements 等是后续执行者创建的文件，不是本次已经实现的代码）：

~~~text
validation/technical/translation/
  README.md             # 本验证设计
  samples.json          # 固定20条样本及人工检查点，已随设计提交
  benchmark.py          # 计划：统一CLI、调度、收集结果
  providers.py          # 计划：三个适配器，单文件即可
  requirements.txt      # 计划：仅实际需要的SDK与HTTP库，锁定实测版本
  .artifacts/           # 忽略目录：venv、临时响应、匿名映射、运行输出
  evidence/YYYY-MM-DD-run-id/  # 后续：脱敏且有权保留的正式证据
  REPORT.md             # 后续：实际结果和选型结论，不预填通过
~~~

推荐在 Windows 本机、与最终用户阅读的网络环境一致地执行；Python 3.10+，标准库加官方阿里 SDK 和 requests（或等价轻量 HTTP 库）。如后续部署服务器网络与本机不同，只对最终两名候选用服务器补充少量延迟复核，不要求本轮部署。依赖安装不修改系统 Python 或正式应用环境：

~~~powershell
# 从 readict-design 根目录执行
cd validation/technical/translation
py -3 -m venv .artifacts/venv
$python = ".\.artifacts\venv\Scripts\python.exe"
& $python -m pip install alibabacloud_alimt20181012 requests
# 执行者记录实际成功使用的直接依赖版本到 requirements.txt
& $python -m pip show alibabacloud_alimt20181012 requests
~~~

优先使用阿里云 OpenAPI 门户当前 V2 SDK 代码生成示例（不手写签名、不混用旧版 SDK）。SDK 依赖实际安装后锁定；一次性排障脚本、虚拟环境、未脱敏原始响应不提交。

### 2.1 已有环境变量

| 变量名 | 用途 | 要求 |
| --- | --- | --- |
| ALIBABA_CLOUD_ACCESS_KEY_ID | alimt 签名 | 必需，专用 RAM 用户 |
| ALIBABA_CLOUD_ACCESS_KEY_SECRET | alimt 签名 | 必需 |
| DASHSCOPE_API_KEY | 百炼 Bearer 鉴权 | 必需 |
| BAILIAN_BASE_URL | 百炼兼容模式 base URL | 必需，与 Key 的地域/工作空间一致，不含 chat/completions |
| TOKENHUB_API_KEY | TokenHub Bearer 鉴权 | 必需 |
| TOKENHUB_BASE_URL | TokenHub base URL | 必需，不含 api/translations |
| ALIMT_ENDPOINT | 可选，阿里机器翻译地域端点 | 未设置采用已实测的官方公共端点 mt.cn-hangzhou.aliyuncs.com |

不重新申请 Key；通过已配置环境变量读取。不要使用 Get-ChildItem Env: 全量打印、curl verbose（可能泄露 Authorization）、将秘密作为 CLI 参数或交给 AI 聊天。只输出 SET/MISSING，读取时校验非空且无首尾空白（提示修正，不擅自改密钥）。Windows 新进程才读取新设置，若 PowerShell 中存在但 Codex 进程读不到，重启对应进程。

~~~powershell
$names = @(
  "ALIBABA_CLOUD_ACCESS_KEY_ID", "ALIBABA_CLOUD_ACCESS_KEY_SECRET",
  "DASHSCOPE_API_KEY", "BAILIAN_BASE_URL",
  "TOKENHUB_API_KEY", "TOKENHUB_BASE_URL"
)
foreach ($name in $names) {
  $v = [Environment]::GetEnvironmentVariable($name, "Process")
  if ([string]::IsNullOrWhiteSpace($v)) { "$name : MISSING" }
  else { "$name : SET" }
}
~~~

安全要求：URL 必须 HTTPS，核对来自各自控制台的官方主机、无 userinfo/query/fragment、无额外 API 后缀；禁止把同一 Key 发送其他供应商域名，HTTP 请求禁自动跨主机重定向，保持证书验证。不要为修复 TLS 设置 verify=False。仅使用自编测试语料，不上传用户 EPUB、账户或私人句子。确认按量调用已开通、余额与账号免费额度足够；不自动购买资源包、不调用开通商品 API。建议为实验设置最多 75 次真实请求、预估费用上限 5 元（目录价估算非实际扣款承诺；先检查控制台限额，缺用量字段时停止估算并查账单）。

## 3. 三个适配器的实际 API 契约

本节据 2026-11-30 核查的官方接口资料编写，最终以账户可用端点和首次真实响应为准。相同输入 text 原样传送；不做 trim、重写或分句。每个适配器返回标准化结果，保留供应商返回的译文原样与状态，不把失败转换为空字符串或原文。

### 3.1 alimt：阿里云通用机器翻译

官方接口 TranslateGeneral，版本 2018-10-12，使用 SDK 处理 AccessKey 签名；不是电商专用 Translate，也不是百炼。权限至少 alimt:TranslateGeneral；当前已配置的 AliyunMTFullAccess 可用于本机验证，正式部署再收紧。源文本上限官方为 5000 字符，本样本远低于限制。

参数对应 SourceLanguage=en、TargetLanguage=zh、SourceText=text、FormatType=text；若实际当前 SDK/API 元数据要求 Scene，使用 general，不能选 title/description 或电商翻译。成功需同时检查 HTTP/业务码与 Data.Translated，避免 HTTP200 业务失败误判。官方示例为 Code=200（按 int/string 兼容）、Data.Translated；RequestId 及 Data.WordCount（如果存在）用于证据与计费核对。

Python V2 SDK 实现骨架（执行者对照当日 OpenAPI 生成代码核对 import、endpoint、字段）：

~~~python
import os
from alibabacloud_alimt20181012.client import Client
from alibabacloud_alimt20181012 import models
from alibabacloud_tea_openapi import models as openapi
from alibabacloud_tea_util import models as util

config = openapi.Config(
    access_key_id=os.environ["ALIBABA_CLOUD_ACCESS_KEY_ID"],
    access_key_secret=os.environ["ALIBABA_CLOUD_ACCESS_KEY_SECRET"],
    endpoint=os.getenv("ALIMT_ENDPOINT", "mt.cn-hangzhou.aliyuncs.com"),
    protocol="https",
)
client = Client(config)  # 每个provider只创建一次，非每句重建
request = models.TranslateGeneralRequest(
    source_language="en", target_language="zh",
    source_text=text, format_type="text",
)
# 当前接口若要求 scene，按官方元数据设 general；不得切换为电商 API
runtime = util.RuntimeOptions(
    connect_timeout=3000, read_timeout=15000, autoretry=False
)
response = client.translate_general_with_options(request, runtime)
# 实际 V2 对象字段/业务码先用一条真实 smoke 验证：
# response.body.code / response.body.data.translated / response.body.request_id
~~~

不要记录完整 SDK 异常对象（可能携带请求签名或请求详情）；只保存脱敏 error_code、HTTP status、错误分类和简短安全说明。若区域端点与默认不同，使用阿里云 API 门户的公共地域端点而非自行猜域名。

官方：[TranslateGeneral API](https://api.aliyun.com/document/alimt/2018-10-12/TranslateGeneral)、[Python SDK 生成](https://api.aliyun.com/api/alimt/2018-10-12/TranslateGeneral?lang=PYTHON&tab=DEMO)、[计费](https://help.aliyun.com/zh/machine-translation/product-overview/billing-overview)。

### 3.2 qwen：Qwen-MT-Flash

POST BAILIAN_BASE_URL.rstrip("/") + "/chat/completions"。Authorization: Bearer DASHSCOPE_API_KEY，Content-Type: application/json，UTF-8。北京业务空间专属 URL 格式 https://{WorkspaceId}.cn-beijing.maas.aliyuncs.com/compatible-mode/v1；旧通用地址是否仍适用于当前 Key 由控制台和实际 smoke 确认，不强行改成北京地址。

~~~json
{
  "model": "qwen-mt-flash",
  "messages": [{"role":"user","content":"She took his silence for consent."}],
  "translation_options": {"source_lang":"English","target_lang":"Chinese"},
  "stream": false
}
~~~

若使用 requests，translation_options 直接置于 JSON 顶层；若改用 OpenAI SDK，使用 extra_body，显式 max_retries=0。成功解析 choices[0].message.content 非空字符串，finish_reason 正常结束（若 length/content_filter 等异常标记不完整），记录 id、实际 model（若存在）及 usage.prompt_tokens/completion_tokens/total_tokens。不要给此专项模型添加 system prompt 或将中文指令拼到原文。记录译文异常，不正则剥离模型多余解释来提高分数。

官方：[Qwen-MT API](https://help.aliyun.com/zh/model-studio/qwen-mt-api)、[模型信息](https://help.aliyun.com/zh/model-studio/qwen-mt-flash)、[模型价格](https://help.aliyun.com/zh/model-studio/model-pricing)。

### 3.3 hunyuan：Hy-MT3-Pro

优先专用翻译接口（不是旧 TMT，也不创建术语库）。POST TOKENHUB_BASE_URL.rstrip("/") + "/api/translations"；广州常用 base URL https://tokenhub.tencentmaas.com/v1，最终以账户控制台为准。Authorization: Bearer TOKENHUB_API_KEY。

~~~json
{
  "model": "hy-mt3-pro",
  "text": "She took his silence for consent.",
  "source": "en",
  "target": "zh",
  "stream": false
}
~~~

官方专用翻译接口响应使用 choices[0].message.content、finish_reason、id、source/target、usage.prompt_tokens/completion_tokens/total_tokens。直接使用，不给 glossary_ids/context/references。若当前账户无法无术语库调用该接口，先记录原接口错误并确认权限/模型，必要时用官方 Chat Completions 兼容接口作同模型替代（messages.user 固定“将以下文本翻译为中文，只输出译文，不要解释：”加原文），记录 protocol=chat 而非 translations，重新跑该候选同一套样本，不能混合两种协议形成一个指标。不得自动转旧 TMT 或其他模型。

官方：[混元调用指南](https://cloud.tencent.com/document/product/1823/132252)、[语言模型调用概览](https://cloud.tencent.com/document/product/1823/130079)、[价格](https://cloud.tencent.com/document/product/1823/130055)。

### 3.4 HTTP 通用实现

qwen/hunyuan 各使用单独 requests.Session，保持连接池但不共享 Authorization；connect timeout 3 秒、read timeout 15 秒；禁自动重试、自动重定向，TLS verify=True。requests 的 read timeout 是等待数据的时间，不等同硬总超时；记录完整实际耗时，整轮另设时间预算；不要强杀线程后自动再发可能计费请求。支持一条最小 smoke，逐条记录。SDK/HTTP 客户端初始化在计时之外，首请求 DNS/TLS 另记冷启动，正式样本同一 client。统一捕获网络/供应商业务错误；保留原始文本、不提供虚假译文。

## 4. 验证执行流程

执行者先写最小 CLI 和三个适配器，避免为每个组件写复杂框架。不需要前端、数据库、Java 应用或压测系统。建议 CLI 契约（以下命令在实际脚本实现后使用，当前不是可运行命令）：

~~~powershell
& $python benchmark.py preflight
& $python benchmark.py smoke --providers alimt,qwen,hunyuan --live
& $python benchmark.py run --providers alimt,qwen,hunyuan --samples samples.json --live
& $python benchmark.py blind --run <实际run-id>
& $python benchmark.py summarize --run <实际run-id>
~~~

preflight、blind、summarize 默认完全离线；smoke/run 必须显式 --live，缺环境变量、无效 URL、未知 provider、样本重复 ID、费用/请求上限不通过则拒绝外呼。run 只纳入 smoke 成功的 provider，输出实际选中的服务和计划调用次数。可单独 --providers qwen 重跑已失败的单项；不默认从头重跑全部供应商。

| 阶段 | 操作 | 预计真实请求 | 退出条件 |
| --- | --- | ---: | --- |
| V01-01 | 环境校验、最小适配器、检查解析与计时 | 0 | 六个变量只报告 SET/MISSING；读取固定语料 |
| V01-02 | 各服务翻译相同一句 S16（冷启动记录） | 3 | 真实中文译文、正常响应、用量/请求ID或缺失原因 |
| V01-03 | 20句 × 已通过 smoke 的3个组件 | 60 | 每样本/组件有一条实际成功或失败记录 |
| V01-04 | 匿名语义评价、延迟/成本统计 | 0 | 20组对照、错误样本、指标、候选建议 |
| V01-05 | 可选：前两名对3个有代表性的争议句复测 | 0～6 | 解决影响选型的问题即可，不为追求覆盖率追加 |

基准 63 次外呼，含可选复测 69 次，额外排障仍受默认 75 次总预算约束；失败和超时也占预算，不以成功数作为调用数。不进行流式、批量接口、100 并发等额外实验。若某个服务无法开通或连接，允许其他服务先比较；报告清楚覆盖不足，不能把未测试候选判为最差。

### 4.1 连通性排障（此前 PowerShell 问题）

此前用户实际观察：DASHSCOPE_API_KEY 和 BAILIAN_BASE_URL 存在；Invoke-RestMethod 提示“基础连接已经关闭: 发送时发生错误”，后续 result 为 null。它说明未取得正常 API 响应，不证明 Key 错误，也不能确认 TLS 是唯一原因。

排障先不发送密钥：
~~~powershell
$PSVersionTable.PSVersion
$apiHost = ([uri]$env:BAILIAN_BASE_URL).Host
Resolve-DnsName $apiHost
Test-NetConnection -ComputerName $apiHost -Port 443
# 若需在 Windows PowerShell 5.1 复测，限定当前进程
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
~~~

确认 base URL 与区域/工作空间、无重复后缀；TCP 成功不代表 TLS/HTTP 成功。检查本机时间、代理/VPN、防火墙、可信 CA；改用 Python requests 或 PowerShell 7 正常验证证书的请求，区分旧 .NET 客户端问题与网络问题。检查代理变量是否存在即可，不输出其可能带凭据的值；保持同一合理网络条件。若证书校验失败修复证书链/网络配置，不禁用校验。切勿用 curl -v 打印认证头。实际 HTTP 错误按下表处理：

| 现象 | 优先排查 | 处理 |
| --- | --- | --- |
| DNS/TCP/TLS 失败 | 域名、区域、网络、代理、CA | 记录阶段，修复后最多一次人工 smoke 重试 |
| 401/签名错误 | Key、签名、地域/endpoint | 不打印密钥，不自动轮换 |
| 403 | 服务开通、RAM 权限、模型白名单 | 查控制台，不授全局管理员 |
| 404 | 错误路由/模型ID/服务地域 | 核对官方调用路径 |
| 400 | 参数/语言/长度/格式 | 对照本节契约，保留脱敏业务码 |
| 429/余额或限额不足 | 调用频率、配额/账单 | 停止该候选，不循环重试、不自动充值 |
| 5xx/超时/断连 | 服务端或网络，可能已经计费 | 记录 UNKNOWN（若请求已发送且未确认），不自动重试 |
| HTTP200但业务码失败/空译文/截断 | 响应结构和业务状态 | 算失败，不能使用 Mock 补结果 |

## 5. 固定测试集

使用同目录 [samples.json](samples.json) 的 20 个自编句子（没有私人 EPUB 或第三方书籍原文），包括普通叙述4、复杂句5、文学表达4、对话/习语4、特殊语法3。每条带 ID、分类、英文 text、参考译文 reference、语义 checks。只把 text 发给翻译服务；reference/checks 用于本地匿名评审。参考译文不是唯一标准，特别是 sister 年龄、反讽或指代不确定时，不惩罚合理等义译法。质量检查优先语义和逻辑，非字面完全一致。

不要事后删除难翻样本、挑选有利句子、根据某模型输出修改检查点。先记录样本文件 SHA-256 和版本；若修正样本，单独新 run，旧结果保留。每个候选使用完全相同的字符串和顺序集合。

## 6. 请求编排、计时与证据结构

为避免不同时间网络波动影响对比：warm-up 每个成功供应商一次；正式轮按 sample 顺序逐个调用，供应商顺序按样本 index 循环轮换 [alimt,qwen,hunyuan]，每次只发送一个请求，间隔约 300ms（不计入响应耗时）。客户端复用，禁止并发/批处理、应用缓存和自动重试；云端缓存若存在记录实际 usage，不假定关闭。计时用 time.perf_counter() 在发送/SDK调用之前到完整响应解析并校验结束，计入网络与签名/解析，不计初始化、sleep、评分或写磁盘；记录 UTC 时间与 elapsed_ms。smoke 不混入20句延迟统计。全轮总耗时/预算超限时中止，未执行记录为 skipped。

每次请求完成即追加到 .artifacts/<run-id>/calls.jsonl（UTF-8），中断保留已有证据；run-id 包含日期时间、样本哈希前缀。已有成功记录不覆盖/不自动补发。建议字段：
~~~json
{
  "run_id": "示例ID",
  "sample_id": "S16",
  "provider": "qwen",
  "model_requested": "qwen-mt-flash",
  "model_returned": null,
  "protocol": "chat",
  "phase": "benchmark",
  "attempt": 1,
  "status": "success",
  "elapsed_ms": null,
  "translation": null,
  "http_status": null,
  "provider_code": null,
  "request_id": null,
  "finish_reason": null,
  "source_chars": null,
  "input_tokens": null,
  "output_tokens": null,
  "total_tokens": null,
  "estimated_cost_cny": null,
  "error_kind": null
}
~~~
以上为字段结构示例，不是真实成功证据；实际 success 必须有非空译文、真实耗时和正确业务状态。未知指标用 null，不能置零。源字符计数 len(text)（样本主要 ASCII）；模型 Token 使用真实 usage，不用 chars/4 替代正式指标；计费字符有官方 WordCount 则另记并与源长度比较。响应只记录允许公开的必要字段，不写 headers、签名 URL、AK、Bearer、Cookie、异常堆栈或用户信息。原始完整响应若必须保留只存忽略目录并先脱敏，正式证据是否可入仓按供应商条款核对；不确定时仅保留匿名评分和统计。

输出 run.json 包含 Python/SDK版本、网络位置（本机/部署机，不含IP）、协议、模型、官方单价记录日期、超时、语料哈希、实际请求数、失败原因。匿名文件 blind.json 或 CSV 含 sample_id, text, reference, checks, option_A/B/C，使用固定随机种子独立打乱每句候选，真实映射单独存 .artifacts，不在评审界面显示供应商/速度/成本。揭盲前完成评分。缺译文用不可用标志，不生成占位译文。

## 7. 质量评审

总权重沿已确认的比较思路：语义准确及完整性50、速度25、中文自然度15、输出稳定性5、成本5。优先排除严重错误，而非用加权分掩盖它们。

每条实际译文填写 accuracy（0～5）、fluency（0～5）、critical（true/false）、error_tags、note。建议用户或人工评审阅读原文及 checks；Codex/AI 可辅助逐句评分，但必须说明评审者及方法，不能把模型互评分当独立人工事实。至少人工复核所有严重错误、分歧较大的句子和最终两名候选各3～5个复杂/文学句；不要求多人评审或额外调用付费裁判模型。

| 分数 | 语义准确性/完整性 | 中文自然度 |
| --- | --- | --- |
| 5 | 原意、逻辑、关键细节完整 | 自然清楚、符合原语气 |
| 4 | 仅轻微措辞/细节不足，不影响理解 | 基本自然，少量生硬 |
| 3 | 主旨正确，但漏译或误译重要细节 | 可理解但明显直译 |
| 2 | 多处语义问题，需重新理解 | 阅读困难 |
| 1 | 主要含义错误 | 很难理解 |
| 0 | 完全错误、无译文 | 无可用译文 |

严重错误（critical）包括否定翻反、主客体互换、虚拟条件当事实、核心从句漏译、因果/时间关系反转、擅加重要信息。辅助标签 negation/role/omission/logic/hallucination/idiom/tone/format。不同合法表达、代词未确定性与文体差异不直接算错；任何 critical 样本都记录原文、译文及实际理由。HTTP 成功但含解释/额外标题/markdown/未翻译段落属于输出异常；不偷偷清洗结果再评分。

## 8. 延迟、稳定性与实际成本

- 延迟：对正式20条成功请求计算 median/P50、P95（nearest-rank，即排序第 ceil(0.95*n) 项）、min/max，另列 smoke 冷启动；样本少只作描述性统计，不宣称 SLA。报告成功样本数及失败/超时数，不能只看最快成功请求。目标普通单句尽量2秒内，建议总体 P50 <= 2s、P95 <= 5s 作为期望而非硬 SLA；若均未达到，权衡质量并记录实际网络瓶颈。
- 稳定性：有效译文且无严重格式异常的数量/20，HTTP/业务失败、空内容、截断、超时独立计数。默认不做重复随机性压测；可选争议句复测不混入初轮指标。
- 费用：传统 API 按实际计费字符，专项模型按输入/输出真实 Token。当前阿里云通用版公开价50元/百万字符，月100万免费字符为账户共享口径；百炼 qwen-mt-flash 参考0.7/1.95元每百万输入/输出 Token；混元 hy-mt3-pro 单价以当前广州地域模型价格与控制台核实并填写，历史参考0.5/2元每百万 Token 不直接当成已核实当前账单。分别记目录价估算与实际扣费/免费抵扣，注明区域/日期，缺 usage 或价格即 null，不用0冒充免费。
- alimt 估算 = 实际计费字符 × 单价 / 1e6；模型估算 = (prompt_tokens × input_price + completion_tokens × output_price) / 1e6。若返回额外计费维度或缓存价，以官方当前口径计算并注明。不确定用量按控制台汇总核对；延迟到账标待核实。展示每千句目录价（实际平均每句成本×1000），不能用请求次数直接比较字符与Token单价。
- 本轮检查供应商数据处理/保留、翻译结果持久化许可、用于公开分发的条件及用户文本隐私。若未能核实译文保存许可，标记待确认，不能据接口调用成功直接允许正式持久保存。

## 9. 如何选择最终供应商

先检查硬门槛：真实调用和输出正常、同一账户可用、凭据可限制、业务范围与数据处理条款可接受。完整比较要求20条均有结果或明确失败；若成功样本不足18条，视为稳定性需复核而不是质量低。严重误译尤其否定/逻辑错误需要单独审查，不能被成本抵消。仅少量样本不能证明长期稳定性。

为减少主观随意性，揭盲后按以下预先固定算法计算辅助分（0～100）：
- Q=50×平均accuracy/5，F=15×平均fluency/5；技术失败按0计入20条，不只计算成功句。
- L=25×min(1, 2000/P50_ms)，只有成功率>=90%时计算，否则标为候选待复核；同时列P95并检查普通句目标。延迟近似时不要因几十毫秒差异决定供应商。
- S=5×有效且无格式异常的数量/20。
- C=5×min(1, 最低可比目录价每千句成本/该候选成本)，仅在所有纳入比较的候选具有可靠成本时计算；缺数据时不补0、三方都去除该5分并以95分为满分标注。若均为零目录价或无法形成比值，改为同分并说明（免费抵扣不参与目录价归一化）。
- 最终辅助分=Q+F+L+S+C。报告同时展示原始指标、critical 数、实际开通/稳定性/授权情况。候选分差不足约3分或质量相近时优先响应快、接入简单、当前账号可用的服务；这只是决策参考阈值，不宣称统计显著性。质量明显更好且延迟可接受则可以选择专项大模型。若传统 API 已足够准确且更快/稳定，则选传统 API。当前不承诺三个供应商中的任何一个必胜。

最终只推荐一个正式 Provider，必要时列第二候选备选但不在 MVP 实现自动切换。如果资料或真实结果不足，明确“待验证”，只执行少量针对性复测，不扩张评测系统。

## 10. 实施任务与最低交付

| 任务 | 执行内容 | 交付 |
| --- | --- | --- |
| M07-V01-01 | 环境检查、依赖、轻量 CLI、适配器 | 可运行脚本，实际依赖版本，三种协议 |
| M07-V01-02 | 各1次真实 smoke，必要时排障 | 真实状态、可用接口、脱敏错误 |
| M07-V01-03 | 固定20句逐个比较 | 60条计划请求的实际记录及跳过原因 |
| M07-V01-04 | 匿名评审、计时/计费统计 | 评分表、汇总及关键错误 |
| M07-V01-05 | 选型说明与最小必要复测 | REPORT.md、推荐供应商及限制 |

只做必要的脚本静态检查、一次离线语料/解析检查和真实 smoke/基准；不建立测试框架、完整 Mock 系统、全量并发/恶意输入测试。不用假结果填充 60 条，不预写通过结论。不要在每个小任务反复全量调用，先修复导致结果无效的错误再执行。按 AGENTS.md 完整任务统一中文提交，保留其他改动。后续正式验证报告按 [模板](../../../templates/validation-report.md) 写明对应提交、环境、真实/失败/未验证数据、评分方法、各服务原始指标及决策理由。证据存独立运行目录，未经许可的原始译文/响应仅保存在忽略目录；报告注明限制。不能以构建或 Mock 成功冒充 API 成功。

报告最小结果表：
| Provider | 成功/20 | critical 数 | accuracy 均值 | fluency 均值 | P50/P95 ms | 元/千句目录价 | 实际扣费 | 结论 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| alimt | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待核 | 待定 |
| qwen | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待核 | 待定 |
| hunyuan | 待测 | 待测 | 待测 | 待测 | 待测 | 待测 | 待核 | 待定 |

## 11. 与正式 M07 的衔接

本轮不写正式翻译模块。选型完成后根据 CR-0006 修订 M07：阅读卡片主动翻译仅发送经校验的当前句；收藏详情若纳入主动翻译须基于用户拥有的附属例句 ID/真实快照，不恢复已清理的书籍定位字段；翻译保存只更新目标已有例句且防删除后复活，不自动追加或覆盖其他例句。是否保存译文、是否允许详情翻译以需求确认及供应商许可为准。下一步编写正式技术执行文档，统一 TranslationProvider、语言映射、超时、额度、缓存、异步 UI 与隐私说明，复用现有 Java/React/MySQL；只接入选定的一家。

原设计提交时仅有 README 与固定 samples.json，尚无真实结果。2026-11-30 已完成独立执行；状态、失败与限制以 REPORT.md 为准。执行者应直接使用本机环境，不让用户复制真实密钥到仓库/聊天。

## 12. 已实现的最小工具与复现

`benchmark.py` 为持久化预算、串行调度、匿名材料及统计 CLI；`providers.py` 为三个真实适配器。无 Mock、付费裁判或测试框架。直接依赖锁在 requirements.txt，实际完整安装版本随证据归档。只支持 Windows 本机预算文件锁。

~~~powershell
# 在本目录，使用已配置的进程环境变量，不把密钥写入命令
py -3 -m venv .artifacts/venv
$python = ".\.artifacts\venv\Scripts\python.exe"
& $python -m pip install -r requirements.txt
& $python -m pip check
& $python benchmark.py preflight
# 以下会真实计费；本轮已经执行，不要为了看结果重复运行
& $python benchmark.py smoke --providers alimt,qwen,hunyuan --then-run --live
# run-id 使用上一命令实际输出；已有保留记录不会自动重发
& $python benchmark.py blind --run <run-id>
# 阅读 blind.json，写完整60条 ratings.json，再执行冻结和揭盲统计
& $python benchmark.py summarize --run <run-id>
~~~

smoke 与正式轮用 `--then-run` 在同一进程复用客户端。恢复用 `run --run <run-id> --providers <标识> --live`；只恢复未预占的请求，不自动重发失败或中断未知请求。`--retry-smoke` 仅允许此前未成功的候选最多第二次 smoke，不能作为反复试用入口。`--hunyuan-protocol chat` 是手动选项，本轮没有使用，不能与专用协议混合比较。

真实调用前核对目录价：脚本仅准入冻结执行日、北京 Qwen 和广州混元，其他日期或地域拒绝外呼，需先重新核价和更新 PRICES/PRICES_DATE。日期检查按 UTC，原始时间戳也为 UTC。全任务预算文件 `.artifacts/budget.json` 不应删除或重置以绕过75次限制。0.05元/次是本实验短句及输出上限下的保守预留，不是实际扣款。

本轮正确的阿里响应 WordCount 类型是字符串；适配器同时保存原始数字字符串及解析整数。缺失值仍为 null。出现未核算缓存用量、计费字段缺失或配额错误时停止该候选后续调用。Qwen 未返回缓存字段不等于证实无缓存；只计算标准目录价，不将其视为账单。

本机完整请求标识与独立匿名映射留在 `.artifacts/20261130T093855Z-c6ec36ee/`。证据目录只归档必要业务字段、原样译文、评分及统计，实际 request_id 替换为 SHA-256，不含密钥、工作空间主机、头部或签名。一次性安装、排障、归档脚本只在忽略目录，不提交。归档译文仅为本轮自编句子的组件选型证据，不授权第三方 EPUB 内容。
