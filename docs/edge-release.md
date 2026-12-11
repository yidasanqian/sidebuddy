# Edge 上架与更新

## 本地准备

运行 `pnpm release:edge`，得到 `.output/edge-submission/`：

| 文件 | 用途 |
| --- | --- |
| `extension.zip` | 上传到 Partner Center 的扩展包，内含根目录 manifest.json |
| `SHA256SUMS.txt` | 扩展包 SHA-256 |
| `store-logo.png` | 128×128 商店 Logo，符合最低尺寸 |
| `store-listing.md` | 商店文案、权限说明及数据披露 |
| `certification-notes.md` | 可复制给审核人员的测试说明 |
| `site/privacy.html` | 只含隐私政策的静态网页，可独立公开托管 |
| `release.json` | 版本、最终 manifest、统计功能是否配置 |

发布命令不会自动读取 `.env.local` 中的 Umami Website ID。需要包含统计功能时，在当前进程显式设置 `WXT_UMAMI_WEBSITE_ID` 为有效 Website UUID；GitHub Actions 则配置同名 Repository variable。未设置时不提供统计功能。以 `release.json` 和实际包行为填写商店数据声明。

## 首次上架

1. 注册免费的 [Edge 开发者账号](https://learn.microsoft.com/microsoft-edge/extensions/publish/create-dev-account)，进入 [Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/public/login?ref=dd)。
2. 将 `site/privacy.html` 发布到你控制的公网 HTTPS 静态站点，确认无登录也可访问。只需发布这个文件，不必公开源码。将真实地址填入商店 Privacy Policy URL；提供实际可用的公开支持联系方式。私有仓库 Issues 不可用作唯一支持入口。
3. 创建新扩展，上传 **内层 `extension.zip`**。Actions 下载文件外层 ZIP 是材料合集，不能直接提交。
4. 选择市场及 Public/Hidden 可见性，参考 `store-listing.md` 填写属性、权限和数据说明，上传 Logo。截图可选；若添加，必须为 1280×800 或 640×480，旧 `docs/screenshots` 不符合尺寸。材料包默认不带旧截图。
5. 根据真实包填写数据声明。即使不含统计，用户消息和网页上下文仍会在发送时传给其选择的模型服务商。对外资料中的名称、功能、支持地址及隐私声明应与实际产品一致。
6. 用自己的模型 Key 完成一次小额真实请求回归；自动测试使用 mock，不能替代这一步。不要把 Key 放进公开文案或材料。
7. 粘贴审核说明，确认后提交认证；在 Partner Center 查看审核结果。首次创建产品必须手动完成。

## GitHub Actions

当前改动提交并推送到默认分支后：

- 普通 CI 会执行检查、构建，并上传 `sidebuddy-edge-submission` 材料。
- Actions → **Edge release** → **Run workflow** → 选择 `main` 和 `package`：仅检查和生成材料，适合首次上架。
- 首次发布后，在 Partner Center → Microsoft Edge → Publish API 创建 **v1.1** 凭据。在 GitHub 仓库 Settings → Secrets and variables → Actions 添加 Secrets：`EDGE_PRODUCT_ID`（Partner Center 的产品 GUID）、`EDGE_CLIENT_ID`、`EDGE_API_KEY`。不要误用商店 URL 中的扩展 ID。
- 每次更新先递增 `package.json` 的版本号，再提交并推送。手动运行 **Edge release**，选择 `submit-update`，将向已有产品提交新包并送审；通过后会自动发布。
- `submit-update` 只允许 `main`，同一仓库串行执行。它不会创建新产品或更新商店文案；文案和隐私链接仍在 Partner Center 修改。
- 工作流成功只表示调用提交接口成功，不代表审核通过或已经上架。去 Partner Center 查看最终状态。

发布凭据仅交给实际提交步骤。不要通过日志、PR、Issues 或聊天粘贴 API Key。自动化复用 WXT 内置的 `wxt submit` 和 Edge v1.1，不需要额外安装发布工具。

官方文档：[首次发布](https://learn.microsoft.com/microsoft-edge/extensions/publish/publish-extension) · [更新 API](https://learn.microsoft.com/microsoft-edge/extensions/update/api/using-addons-api) · [WXT 发布](https://wxt.dev/guide/essentials/publishing)
