# DSH Official Guard · 屏蔽 DeepSeek 官方连接

给使用第三方模型或本地模型的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 用户。一个开关停用内置的官方账号、模型 API、云端工具和日志上报。

**插件不依赖 Surge。** 安装并启用 npm 插件即可，无需额外启动器、网络代理或拦截规则。详见[删除 Surge 模块后的抓包实测](#删除-surge-模块后的抓包实测)。

**Desktop 仍会检查更新。** 本插件不提供整机网络隔离，也不保证所有官方域名零连接。详见[隐私与网络边界](#隐私与网络边界)。

[安装包与版本](https://www.npmjs.com/package/@nakiripolaris/dsh-official-guard) · [源码](https://github.com/Polaris-Leo/dsh-official-guard) · [反馈问题](https://github.com/Polaris-Leo/dsh-official-guard/issues)

v0.3.1 仅更新 README，运行代码与 v0.3.0 完全相同。已使用 v0.3.0 的用户无需升级。

## 快速安装

先在 Harness 里配置一个可用的第三方或本地模型，确认能正常对话。插件不会自动迁移会话。使用官方模型的旧会话需要手动换模型。

适用范围为 DSH `>=0.4.0-rc.1 <0.5.0-0`，Node.js `>=24.9.0`。可先执行 `dsh --version` 检查宿主版本。Desktop 和 Web 的插件配置相互独立，按你使用的客户端选择安装方式。

### Desktop

首次使用先打开一次客户端。**完全退出 Desktop**，在终端执行以下命令，然后重新打开原版应用。

```sh
dsh plugin --profile desktop add @nakiripolaris/dsh-official-guard@0.3.1 --ignore-scripts
```

macOS 安装在默认目录但终端找不到 `dsh` 时，可直接使用应用自带的命令。

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add @nakiripolaris/dsh-official-guard@0.3.1 --ignore-scripts
```

### Web

停止 Web 宿主，执行以下命令，再按原来的方式启动。

```sh
dsh plugin --profile web add @nakiripolaris/dsh-official-guard@0.3.1 --ignore-scripts
```

如果你的客户端提供按 npm 包名安装的入口，也可以在插件安装页输入 `@nakiripolaris/dsh-official-guard@0.3.1`。安装后重启对应宿主。两个配置都需要时，分别安装一次。

## 确认生效

1. 打开 **插件 → 我的**，搜索「屏蔽 DeepSeek 官方连接」。英文名称为 **Block DeepSeek connections**。
2. 打开详情，检查顶部开关已开启，`polaris-official-guard` 显示「运行中」。请保持「包含的组件」开启。仅关闭子组件会导致账号限制和网络拦截不完整。
3. 新建会话，选择第三方或本地模型发送一条测试消息。内置的官方登录和官方模型入口应已停用。第三方平台提供的同名 DeepSeek 模型仍可使用。

首次启动 Desktop 可能仍显示欢迎页。可选「添加 API Key → 稍后配置」进入，无需填写 DeepSeek 官方密钥。

## 隐私与网络边界

| 功能 | 启用后的行为 |
| --- | --- |
| 官方账号 | 禁止发起登录、退出、读取在线资料和交付账号凭据。保留 Desktop 打开窗口所需的本地状态读取和订阅。 |
| 模型与工具 | 停用内置的官方账号模型、API Key 模型、搜索和网页获取。依赖官方鉴权的语音功能也可能不可用。 |
| 日志与遥测 | 停用随模型请求附加的会话日志、插件清单上报、会话遥测、反馈入口、产品分析和 Desktop 远程配置。自定义的同类上报地址也会停用。 |
| 第三方和本地模型 | 保留独立供应商配置。按目标地址判断，模型名中含有 DeepSeek 不会触发拦截。 |
| 本地数据 | 不删除密钥、历史会话或本地日志，不注销服务器上的账号。 |
| Desktop 更新 | 保留 Desktop 自带的版本检查和更新下载。 |

插件只作用于安装它的 DSH 配置。它会检查 pi-ai 请求地址，并在宿主进程当前的 Undici 全局调度器拦截 `deepseek.com`、`deepseeksvc.com` 及其子域。共用该调度器的其他插件访问这些地址也会受限。独立网络客户端、内嵌浏览器、外部进程和第三方网关的上游不在控制范围内。发送给第三方模型的数据仍由该供应商处理。

Desktop 的原生更新器在插件加载前就会检查更新。更新请求可能包含版本、架构、语言和时区等信息，版本清单请求还带有更新器的持久设备标识。此前已经发出或排队的请求无法撤回。

### 删除 Surge 模块后的抓包实测

测试使用 macOS 版 DeepSeek Harness Desktop `0.4.0-rc.2` 和 npm 正式版 `@nakiripolaris/dsh-official-guard@0.3.0`。测试前已删除旧模块 `DSH-Official-Guard.sgmodule`，确认 Surge 的模块列表、生效配置和临时规则中均无残留。Surge 仅用于观察连接，没有拦截本次测试流量。

**约 181 秒的观察期内，Harness 只连接了两个已知的 DeepSeek 官方域名，各 1 次。** 两次连接均发生在独立配置的 Desktop 冷启动时，与原生更新器的配置一致。同期，日常配置下的火山方舟第三方模型连接正常收发数据。

| 保留的更新检查连接 | 原生更新器的用途 | 本次连接数 |
| --- | --- | ---: |
| `harness.deepseek.com` | 检查更新策略 | 1 |
| `download.deepseek.com` | 获取版本清单，也用于下载更新 | 1 |

插件没有将这两个域名加入白名单。通过插件保护的请求通道访问它们仍会被拦截。抓包记录的是连接元数据，未解密 HTTPS 内容。

**隔离对照测试**中，两组 Desktop 都生成了相同的合成反馈。测试用本机代理记录 TLS 握手，用本机接收器统计日志和遥测，避免将测试内容发往官方服务。

| 检查项 | 未安装插件 | 启用 npm 插件 |
| --- | ---: | ---: |
| 官方模型 API 的 TLS 握手尝试 | 1 | 0 |
| 会话日志上报 | 1 | 0 |
| 产品分析上报 | 1 | 0 |

官方登录、账号资料、模型请求和域名访问等 9 项主动测试均返回 `DSH_OFFICIAL_BLOCKED`。以上结果仅覆盖本次版本和测试场景，升级宿主后请重新验证。

## 恢复、升级与卸载

临时恢复官方服务时，关闭**详情顶部的整个插件开关**并重启对应宿主。原来的配置和凭据可重新生效。需要退出官方账号时也请先关闭插件。

升级时将安装命令中的版本号换成目标版本，安装后重启并核对版本。如果曾使用 v0.2.0 的可选 Surge 模块，请在 Surge 中停用或删除 `DSH-Official-Guard`，以免它继续拦截原生更新。插件不会修改 Surge 设置。

卸载前先退出对应宿主，选择一条命令执行，再重新打开。

```sh
# Desktop
dsh plugin --profile desktop remove @nakiripolaris/dsh-official-guard

# Web
dsh plugin --profile web remove @nakiripolaris/dsh-official-guard
```

## 常见问题

- **装完看不到插件**　确认安装命令中的配置名与当前宿主相同。检查终端与 Desktop 是否使用了不同的 `DSH_HOME`。若安装到了旧版本，请使用上面的精确版本号。
- **第三方模型也不可用**　即使改了服务地址，内置官方适配器也会被整体停用。请在独立的第三方供应商配置中填写服务商提供的地址和密钥，避免把地址指向官方域名。
- **升级 Harness 后效果异常**　后加载的配置或替换网络调度器的插件可能影响拦截。请先停止发送敏感内容，核对插件状态，并在反馈中附上宿主版本、插件版本、配置名和脱敏复现步骤。不要上传密钥、完整配置或对话日志。

## 开发与验证

本插件无需单独安装依赖。克隆仓库后可直接运行测试和打包。

```sh
npm test
npm pack --ignore-scripts
```

独立社区插件，与 DeepSeek 官方无隶属关系。采用 [MIT 许可证](https://github.com/Polaris-Leo/dsh-official-guard/blob/main/LICENSE)。
