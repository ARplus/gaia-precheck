/**
 * extractor.js — 内容提取器
 * 按文件类型提取可读文本内容
 */

const fs = require('fs')
const path = require('path')

const MAX_TEXT_CHARS = 8000  // 单文件最多提取字符数
const PREVIEW_LINES = 30     // 大文件截取前N行

/**
 * 提取文件内容（返回纯文本摘录）
 * @param {Object} fileInfo - scanner 返回的 FileInfo
 * @returns {Promise<string>} 提取的文本内容
 */
async function extract(fileInfo) {
  const { path: filePath, type, ext, size } = fileInfo

  try {
    switch (type) {
      case 'document':
        return await extractDocument(filePath, ext, size)
      case 'spreadsheet':
        return await extractSpreadsheet(filePath, ext)
      case 'presentation':
        return await extractPresentation(filePath, ext)
      case 'data':
        return extractText(filePath, size)
      case 'code':
        return extractText(filePath, size)
      case 'image':
        return `[图片文件，${formatSize(size)}]`
      case 'media':
        return `[媒体文件，${formatSize(size)}]`
      case 'archive':
        return `[压缩包，${formatSize(size)}]`
      default:
        if (size < 50 * 1024) return extractText(filePath, size)
        return `[未知类型文件，${formatSize(size)}]`
    }
  } catch (e) {
    return `[提取失败: ${e.message}]`
  }
}

async function extractDocument(filePath, ext, size) {
  if (ext === '.pdf') {
    try {
      const pdfParse = require('pdf-parse')
      const buffer = fs.readFileSync(filePath)
      const data = await pdfParse(buffer)
      return truncate(data.text, MAX_TEXT_CHARS)
    } catch (e) {
      return `[PDF提取失败: ${e.message}]`
    }
  }

  if (ext === '.docx' || ext === '.doc') {
    try {
      const mammoth = require('mammoth')
      const result = await mammoth.extractRawText({ path: filePath })
      return truncate(result.value, MAX_TEXT_CHARS)
    } catch (e) {
      return `[Word文档提取失败: ${e.message}]`
    }
  }

  // .txt .md .rtf 等纯文本
  return extractText(filePath, size)
}

async function extractSpreadsheet(filePath, ext) {
  if (ext === '.csv') {
    return extractText(filePath, 50 * 1024) // CSV直接读，限50KB
  }

  try {
    const XLSX = require('xlsx')
    const workbook = XLSX.readFile(filePath)
    const sheets = []

    for (const sheetName of workbook.SheetNames.slice(0, 5)) { // 最多5个sheet
      const sheet = workbook.Sheets[sheetName]
      const csv = XLSX.utils.sheet_to_csv(sheet)
      const lines = csv.split('\n').slice(0, 20).join('\n') // 每sheet取前20行
      sheets.push(`[Sheet: ${sheetName}]\n${lines}`)
    }

    return truncate(sheets.join('\n\n'), MAX_TEXT_CHARS)
  } catch (e) {
    return `[表格提取失败: ${e.message}]`
  }
}

async function extractPresentation(filePath, ext) {
  if (ext === '.pptx') {
    try {
      // PPTX是ZIP，提取slide XML中的文本
      const AdmZip = require('adm-zip') // 可选依赖
      const zip = new AdmZip(filePath)
      const slideEntries = zip.getEntries()
        .filter(e => e.entryName.match(/ppt\/slides\/slide\d+\.xml/))
        .slice(0, 20)

      const texts = []
      for (const entry of slideEntries) {
        const xml = entry.getData().toString('utf8')
        // 简单提取 <a:t> 标签内文本
        const matches = xml.match(/<a:t[^>]*>([^<]+)<\/a:t>/g) || []
        const slideText = matches.map(m => m.replace(/<[^>]+>/g, '')).join(' ')
        if (slideText.trim()) texts.push(slideText)
      }

      return truncate(texts.join('\n'), MAX_TEXT_CHARS)
    } catch (e) {
      return `[PPT提取失败: ${e.message}]`
    }
  }
  return `[演示文件，${formatSize(filePath)}]`
}

function extractText(filePath, size) {
  if (size > 200 * 1024) {
    // 大文件只取前PREVIEW_LINES行
    const content = fs.readFileSync(filePath, 'utf8')
    const lines = content.split('\n')
    const preview = lines.slice(0, PREVIEW_LINES).join('\n')
    return `${preview}\n... [文件过大，仅显示前${PREVIEW_LINES}行，共${lines.length}行]`
  }
  const content = fs.readFileSync(filePath, 'utf8')
  return truncate(content, MAX_TEXT_CHARS)
}

function truncate(text, maxChars) {
  if (!text) return ''
  if (text.length <= maxChars) return text.trim()
  return text.slice(0, maxChars).trim() + `\n... [内容已截断，共${text.length}字符]`
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}

module.exports = { extract, formatSize }
