/**
 * index.js — gaia-precheck 主入口
 * 串联 scanner → extractor → analyzer → context-writer
 */

const path = require('path')
const fs = require('fs')
const { scan } = require('./scanner')
const { extract, formatSize } = require('./extractor')
const { analyze } = require('./analyzer')
const { write } = require('./context-writer')

/**
 * 执行 precheck
 * @param {Object} options
 * @param {string} options.folderPath - 要扫描的文件夹
 * @param {string} [options.outputDir] - CONTEXT.md 输出目录（默认：folderPath）
 * @param {string} [options.taskHint] - 任务说明
 * @param {Function} [options.onProgress] - 进度回调 (current, total, filename)
 * @returns {Promise<PrecheckResult>}
 */
async function precheck(options) {
  const {
    folderPath,
    outputDir,
    taskHint,
    onProgress = () => {}
  } = options

  const absPath = path.resolve(folderPath)

  if (!fs.existsSync(absPath)) {
    throw new Error(`目录不存在: ${absPath}`)
  }

  const stat = fs.statSync(absPath)
  if (!stat.isDirectory()) {
    throw new Error(`路径不是目录: ${absPath}`)
  }

  // 1. 扫描文件树
  const { files, stats } = scan(absPath)

  if (files.length === 0) {
    throw new Error('目录为空或没有可处理的文件')
  }

  // 2. 提取内容（可读类型）
  const READABLE_TYPES = new Set(['document', 'spreadsheet', 'presentation', 'data', 'code'])
  const toExtract = files.filter(f => READABLE_TYPES.has(f.type))
  const extractedFiles = []

  for (let i = 0; i < toExtract.length; i++) {
    const fileInfo = toExtract[i]
    onProgress(i + 1, toExtract.length, fileInfo.name)
    const content = await extract(fileInfo)
    extractedFiles.push({ fileInfo, content })
  }

  // 不可读类型也加进去（仅记录元信息）
  const nonReadable = files
    .filter(f => !READABLE_TYPES.has(f.type))
    .map(f => ({ fileInfo: f, content: `[${f.type}文件，${formatSize(f.size)}]` }))

  const allExtracted = [...extractedFiles, ...nonReadable]

  // 3. 分析
  const analysis = analyze(extractedFiles) // 只分析可读内容

  // 4. 写 CONTEXT.md
  const outDir = outputDir ? path.resolve(outputDir) : absPath
  const outputPath = path.join(outDir, 'CONTEXT.md')

  const { charCount } = write({
    folderPath: absPath,
    outputPath,
    files,
    stats,
    extractedFiles: allExtracted,
    analysis,
    taskHint
  })

  return {
    folderPath: absPath,
    outputPath,
    files,
    stats,
    analysis,
    charCount
  }
}

module.exports = { precheck }
