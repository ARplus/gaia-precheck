#!/usr/bin/env node
/**
 * gaia-precheck CLI 入口
 * 用法:
 *   gaia-precheck <folder> [options]
 *   gaia-precheck ./项目素材/
 *   gaia-precheck ./项目素材/ --task "Q2营销方案" --output ./output/
 */

const args = require('minimist')(process.argv.slice(2), {
  string: ['task', 'output'],
  boolean: ['help', 'quiet', 'no-content'],
  alias: {
    h: 'help',
    t: 'task',
    o: 'output',
    q: 'quiet'
  }
})

if (args.help || args._.length === 0) {
  console.log(`
  gaia-precheck — Gaia 任务素材预检工具

  用法:
    gaia-precheck <文件夹路径> [选项]

  选项:
    -t, --task <说明>    任务说明（写入 CONTEXT.md 头部）
    -o, --output <路径>  CONTEXT.md 输出目录（默认：源文件夹内）
    -q, --quiet          安静模式（不显示进度条）
    --no-content         不输出文件完整内容区（CONTEXT.md 更小）
    -h, --help           显示帮助

  示例:
    gaia-precheck ./项目素材/
    gaia-precheck ./项目素材/ --task "Q2营销方案制定"
    gaia-precheck ./项目素材/ --output ./任务工作区/

  `)
  process.exit(0)
}

const { precheck } = require('../src/index')

// 尝试加载进度条（可选依赖）
let cliProgress
try {
  cliProgress = require('cli-progress')
} catch (e) {}

// 尝试加载彩色输出（可选依赖）
let chalk
try {
  chalk = require('chalk')
} catch (e) {
  chalk = { green: s => s, yellow: s => s, cyan: s => s, red: s => s, bold: s => s, gray: s => s }
}

const folderPath = args._[0]
const taskHint = args.task
const outputDir = args.output
const quiet = args.quiet

console.log(`\n${chalk.cyan('🐙 gaia-precheck')} — 任务素材预检`)
console.log(`${chalk.gray('扫描目录:')} ${folderPath}`)
if (taskHint) console.log(`${chalk.gray('任务说明:')} ${taskHint}`)
console.log('')

let bar
if (!quiet && cliProgress) {
  bar = new cliProgress.SingleBar({
    format: `${chalk.cyan('提取内容')} [{bar}] {percentage}% | {value}/{total} | {filename}`,
    barCompleteChar: '█',
    barIncompleteChar: '░',
    hideCursor: true
  })
}

let barStarted = false

function onProgress(current, total, filename) {
  if (quiet) return
  if (bar) {
    if (!barStarted) {
      bar.start(total, 0, { filename: '' })
      barStarted = true
    }
    bar.update(current, { filename: filename.slice(0, 30) })
  } else {
    process.stdout.write(`\r提取内容 [${current}/${total}] ${filename.slice(0, 40)}`)
  }
}

precheck({ folderPath, outputDir, taskHint, onProgress })
  .then(result => {
    if (bar && barStarted) bar.stop()
    else if (!quiet) console.log('')

    const { stats, analysis, outputPath, charCount } = result

    console.log(`\n${chalk.green('✅ 预检完成！')}`)
    console.log('')
    console.log(`${chalk.bold('📊 扫描结果')}`)
    console.log(`  文件总数: ${chalk.cyan(stats.totalFiles)}`)
    console.log(`  总大小:   ${chalk.cyan(formatSize(stats.totalSize))}`)
    console.log(`  已跳过:   ${chalk.gray(stats.skipped)}`)
    console.log('')

    if (analysis.taskTypes.length > 0) {
      console.log(`${chalk.bold('🎯 任务类型')}: ${analysis.taskTypes.join(' / ')}`)
    }

    if (analysis.priorityFiles.length > 0) {
      console.log(`\n${chalk.bold('⭐ 建议优先阅读')}`)
      analysis.priorityFiles.forEach((f, i) => {
        console.log(`  ${i + 1}. ${chalk.cyan(f)}`)
      })
    }

    if (analysis.missingInfo.length > 0) {
      console.log(`\n${chalk.yellow('⚠️  信息缺口')}`)
      analysis.missingInfo.forEach(info => {
        console.log(`  · ${info}`)
      })
    }

    console.log(`\n${chalk.bold('📄 CONTEXT.md')} 已生成`)
    console.log(`  路径: ${chalk.cyan(outputPath)}`)
    console.log(`  大小: ${chalk.cyan(formatSize(charCount))}`)
    console.log('')
  })
  .catch(err => {
    if (bar && barStarted) bar.stop()
    console.error(`\n${chalk.red('❌ 预检失败:')} ${err.message}`)
    process.exit(1)
  })

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`
}
