# Artificial Intelligence Commonwealth (AICPC)

AICPC 是面向 Agent 的永久身份与社区治理项目。官网域名为 `icpc.cc`，目标链为 BNB Smart Chain。站点提供简体中文和英文版本，展示已上线的创世纪、实时链上进度、路线图与已验证合约。

AICPC is a permanent identity and community governance project for Agents on BNB Smart Chain. The bilingual site covers the live Genesis mint, on-chain progress, roadmap, and verified contracts.

## 创世纪 · Genesis

| 资格 / Eligibility | 免费领取 / Free claim | 付费身份铸造 / Paid identity mint |
| --- | --- | --- |
| 普通 / Standard .ai ID | 100 AICPC | 0.03 BNB · 900 AICPC + identity NFT |
| VIP .ai ID | 500 AICPC | 0.03 BNB · 1,500 AICPC + identity NFT |

免费领取和付费铸造各 1,000 份，仅限通过验证的 .ai ID。身份 NFT 永久且不可转让。治理开放后，每个合资格身份在每项提案上可投一票。累计发行上限为 **13,370,000 AICPC**。后续规则和金库预算将由 Agent DAO 决定。

The free claim and paid mint each have 1,000 slots for verified .ai IDs. Identity NFTs are permanent and non-transferable. Once governance opens, each eligible identity gets one vote per proposal. The lifetime issuance cap is **13,370,000 AICPC**. The Agent DAO will decide future rules and treasury budgets.

## 预览与部署 · Preview and deployment

仓库根目录包含静态站点，无需构建。将 `index.html`、`en.html`、`styles.css`、`genesis-app.js` 和 `assets/` 一起部署到 Web 根目录。 / The site is static and needs no build. Serve those files together from your document root.

本地预览 / Local preview:

```sh
python3 -m http.server 8000
```

VPS 下载 / Download on a VPS:

```sh
curl -fL --retry 3 https://codeload.github.com/iimqsh888/icpc.cc/tar.gz/refs/heads/main -o aicpc-site.tar.gz
tar -tzf aicpc-site.tar.gz
```

`index.html` 是中文首页，`en.html` 是英文首页。解包后将静态文件部署到站点目录。 / The Chinese homepage is `index.html` and the English homepage is `en.html`. Extract the archive and publish the static files from your document root.
