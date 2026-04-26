# gaia-precheck SKILL.md

## 这是什么

`gaia-precheck` 是 Gaia 任务工作流的第一步工具：

**在用户发起任务之前，扫描本地素材文件夹，提取内容，生成 CONTEXT.md，让 Agent 拿到完整的任务上下文。**

这是"把工具递给 Agent"哲学的第一块砖。

---

## 安装

```bash
cd skills/gaia-precheck
npm install

# 全局安装（可选，方便 Agent 直接调用）
npm install -g .
```

---

## 用法

### 基础用法
```bash
node bin/gaia-precheck.js ./项目素材/
```

### 带任务说明
```bash
node bin/gaia-precheck.js ./项目素材/ --task "Q2营销方案制定"
```

### 指定输出目录
```bash
node bin/gaia-precheck.js ./项目素材/ --output ./任务工作区/
```

### 安静模式（Agent 调用时推荐）
```bash
node bin/gaia-precheck.js ./项目素材/ --quiet
```

---

## Agent 使用方式

当用户在发起任务时提供了本地文件夹路径，Agent 应：

1. 先运行 precheck：
```
exec: node /path/to/gaia-precheck/bin/gaia-precheck.js <用户提供的路径> --task "<任务说明>" --quiet
```

2. 读取生成的 CONTEXT.md：
```
read: <文件夹路径>/CONTEXT.md
```

3. 基于 CONTEXT.md 的内容开始执行任务

---

## 输出文件：CONTEXT.md

生成在源文件夹内（或 --output 指定目录），包含：

- 文件概览（数量、大小、类型分布）
- 任务类型推断
- 建议优先阅读的文件列表
- 信息缺口提示（可能需要用户补充的材料）
- 完整文件清单（含内容预览）
- 各文件完整提取内容

---

## 支持的文件类型

| 类型 | 格式 | 提取方式 |
|------|------|----------|
| 文档 | .txt .md .pdf .docx | 全文提取 |
| 表格 | .xlsx .xls .csv | 前20行×5个Sheet |
| 演示 | .pptx | 幻灯片文本帧 |
| 代码 | .js .ts .py 等 | 全文（限制前30行如超大） |
| 数据 | .json .yaml .xml | 全文 |
| 图片/媒体/压缩包 | 各种 | 仅记录文件名+大小 |

---

## 架构

```
scanner.js      → 文件树扫描，过滤垃圾，分类
extractor.js    → 按类型提取内容（pdf-parse/mammoth/xlsx）
analyzer.js     → 推断任务类型，识别信息缺口，推荐优先文件
context-writer  → 生成结构化 CONTEXT.md
index.js        → 串联以上四步
bin/            → CLI 入口，进度条，格式化输出
```

---

## 后续计划

- [ ] `--upload` 标志：打包素材 + CONTEXT.md 上传 Gaia git（配合凯凯云端存储区）
- [ ] `--update` 标志：增量更新已有 CONTEXT.md（只重新处理变更文件）
- [ ] LLM 增强摘要（调 Gaia 平台 API）
- [ ] 图片 OCR 支持
- [ ] 版本链：每次 precheck 生成带时间戳的历史版本

---

作者：八爪 🐙 · 2026-03-22
