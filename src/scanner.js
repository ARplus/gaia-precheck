/**
 * scanner.js — 文件树扫描器
 * 递归扫描目录，过滤垃圾文件，按类型分桶
 */

const fs = require('fs')
const path = require('path')

// 忽略的目录
const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg',
  '__pycache__', '.cache', '.temp', '.tmp',
  'dist', 'build', '.next', '.nuxt',
  'vendor', 'bower_components'
])

// 忽略的文件名/扩展名
const IGNORE_FILES = new Set([
  '.DS_Store', 'Thumbs.db', 'desktop.ini',
  '.gitignore', '.gitkeep', '.npmignore'
])

const IGNORE_EXTENSIONS = new Set([
  '.pyc', '.pyo', '.class', '.o', '.obj',
  '.lock', '.log', '.tmp', '.temp',
  '.exe', '.dll', '.so', '.dylib'
])

// 文件类型分桶
const TYPE_MAP = {
  document: ['.txt', '.md', '.pdf', '.docx', '.doc', '.rtf', '.odt', '.pages'],
  spreadsheet: ['.xlsx', '.xls', '.csv', '.ods', '.numbers'],
  presentation: ['.pptx', '.ppt', '.odp', '.key'],
  image: ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.svg', '.webp', '.tiff'],
  code: ['.js', '.ts', '.py', '.java', '.go', '.rs', '.cpp', '.c', '.h', '.cs', '.php', '.rb', '.swift'],
  data: ['.json', '.xml', '.yaml', '.yml', '.toml', '.ini', '.env'],
  media: ['.mp4', '.mp3', '.wav', '.avi', '.mov', '.mkv', '.flac'],
  archive: ['.zip', '.tar', '.gz', '.rar', '.7z'],
}

function getFileType(ext) {
  for (const [type, exts] of Object.entries(TYPE_MAP)) {
    if (exts.includes(ext.toLowerCase())) return type
  }
  return 'other'
}

/**
 * 递归扫描目录
 * @param {string} dirPath - 目录路径
 * @param {number} maxDepth - 最大深度（默认5）
 * @returns {{ files: FileInfo[], stats: ScanStats }}
 */
function scan(dirPath, maxDepth = 5) {
  const files = []
  const stats = {
    totalFiles: 0,
    totalSize: 0,
    skipped: 0,
    byType: {}
  }

  function walk(currentPath, depth) {
    if (depth > maxDepth) return

    let entries
    try {
      entries = fs.readdirSync(currentPath, { withFileTypes: true })
    } catch (e) {
      return // 无权限或不存在，跳过
    }

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name)

      if (entry.isDirectory()) {
        if (IGNORE_DIRS.has(entry.name) || entry.name.startsWith('.')) continue
        walk(fullPath, depth + 1)
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase()

        // 过滤忽略文件
        if (IGNORE_FILES.has(entry.name) || IGNORE_EXTENSIONS.has(ext)) {
          stats.skipped++
          continue
        }

        let fileStat
        try {
          fileStat = fs.statSync(fullPath)
        } catch (e) {
          stats.skipped++
          continue
        }

        const type = getFileType(ext)
        const relativePath = path.relative(dirPath, fullPath)

        const fileInfo = {
          name: entry.name,
          path: fullPath,
          relativePath,
          ext: ext || '(no ext)',
          type,
          size: fileStat.size,
          mtime: fileStat.mtime
        }

        files.push(fileInfo)
        stats.totalFiles++
        stats.totalSize += fileStat.size
        stats.byType[type] = (stats.byType[type] || 0) + 1
      }
    }
  }

  walk(dirPath, 0)

  // 按类型+路径排序
  files.sort((a, b) => {
    if (a.type !== b.type) return a.type.localeCompare(b.type)
    return a.relativePath.localeCompare(b.relativePath)
  })

  return { files, stats }
}

module.exports = { scan, getFileType, TYPE_MAP }
