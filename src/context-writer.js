/**
 * context-writer.js — CONTEXT.md 生成器
 * 把分析结果写成结构化的 Markdown，供 Agent 读取
 */

const fs = require('fs')
const path = require('path')
const { formatSize } = require('./extractor')

const TYPE_ICONS = {
  document: '📄',
  spreadsheet: '📊',
  presentation: '📋',
  image: '🖼️',
  code: '💻',
  data: '🗂️',
  media: '🎵',
  archive: '📦',
  other: '📎'
}

/**
 * 生成 CONTEXT.md 文件
 * @param {Object} params
 * @param {string} params.folderPath - 源文件夹路径
 * @param {string} params.outputPath - CONTEXT.md 输出路径
 * @param {Array} params.files - scanner 返回的文件列表
 * @param {Object} params.stats - 扫描统计
 * @param {Array} params.extractedFiles - [{fileInfo, content}]
 * @param {Object} params.analysis - analyzer 返回的分析结果
 * @param {string} [params.taskHint] - 用户提供的任务说明（可选）
 */
function write({ folderPath, outputPath, files, stats, extractedFiles, analysis, taskHint }) {
  const now = new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })
  const contentMap = new Map(extractedFiles.map(f => [f.fileInfo.relativePath, f.content]))

  const lines = []

  // 头部
  lines.push(`# 📁 Task Context`)
  lines.push(``)
  lines.push(`> **生成时间：** ${now}`)
  lines.push(`> **源目录：** \`${folderPath}\``)
  if (taskHint) lines.push(`> **任务说明：** ${taskHint}`)
  lines.push(``)

  // 概览统计
  lines.push(`## 📊 文件概览`)
  lines.push(``)
  lines.push(`| 项目 | 数量 |`)
  lines.push(`|------|------|`)
  lines.push(`| 总文件数 | ${stats.totalFiles} |`)
  lines.push(`| 总大小 | ${formatSize(stats.totalSize)} |`)
  lines.push(`| 已跳过 | ${stats.skipped} |`)
  for (const [type, count] of Object.entries(stats.byType)) {
    lines.push(`| ${TYPE_ICONS[type] || '📎'} ${type} | ${count} |`)
  }
  lines.push(``)

  // 任务类型推断
  if (analysis.taskTypes.length > 0) {
    lines.push(`## 🎯 任务类型推断`)
    lines.push(``)
    lines.push(analysis.taskTypes.map(t => `\`${t}\``).join(' · '))
    lines.push(``)
  }

  // 优先阅读
  if (analysis.priorityFiles.length > 0) {
    lines.push(`## ⭐ Agent 建议优先阅读`)
    lines.push(``)
    analysis.priorityFiles.forEach((f, i) => {
      lines.push(`${i + 1}. \`${f}\``)
    })
    lines.push(``)
  }

  // 信息缺口
  if (analysis.missingInfo.length > 0) {
    lines.push(`## ⚠️ 信息缺口（可能需要补充）`)
    lines.push(``)
    analysis.missingInfo.forEach(info => {
      lines.push(`- [ ] ${info}`)
    })
    lines.push(``)
  }

  // 文件清单（详细）
  lines.push(`## 📋 完整文件清单`)
  lines.push(``)

  // 按类型分组
  const byType = {}
  for (const file of files) {
    if (!byType[file.type]) byType[file.type] = []
    byType[file.type].push(file)
  }

  for (const [type, typeFiles] of Object.entries(byType)) {
    const icon = TYPE_ICONS[type] || '📎'
    lines.push(`### ${icon} ${type} (${typeFiles.length})`)
    lines.push(``)

    for (const file of typeFiles) {
      const content = contentMap.get(file.relativePath) || ''
      const isReadable = content && !content.startsWith('[')
      const sizeStr = formatSize(file.size)

      lines.push(`#### \`${file.relativePath}\` · ${sizeStr}`)
      lines.push(``)

      if (isReadable && content.length > 0) {
        // 只展示前200字符作为预览
        const preview = content.slice(0, 200).replace(/\n+/g, ' ').trim()
        const hasMore = content.length > 200
        lines.push(`> ${preview}${hasMore ? '...' : ''}`)
      } else {
        lines.push(`> ${content || '（无法读取内容）'}`)
      }
      lines.push(``)
    }
  }

  // 完整内容区（供 Agent 深度读取）
  lines.push(`---`)
  lines.push(``)
  lines.push(`## 📖 文件完整内容`)
  lines.push(``)
  lines.push(`> 以下为各文件完整提取内容，Agent 可直接参考`)
  lines.push(``)

  for (const { fileInfo, content } of extractedFiles) {
    if (!content || content.startsWith('[')) continue
    lines.push(`### 📄 ${fileInfo.relativePath}`)
    lines.push(``)
    lines.push('```')
    lines.push(content)
    lines.push('```')
    lines.push(``)
  }

  // 写文件
  const output = lines.join('\n')
  fs.writeFileSync(outputPath, output, 'utf8')

  return { outputPath, charCount: output.length }
}

module.exports = { write }
