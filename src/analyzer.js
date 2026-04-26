/**
 * analyzer.js — 内容分析器
 * 基于提取的内容，识别信息缺口，推断优先文档
 */

// 常见的信息类型关键词（中英双语）
const INFO_PATTERNS = {
  '竞品分析': /竞品|竞争对手|competitor|rival|benchmark/i,
  '用户画像': /用户画像|用户研究|persona|目标用户|target user/i,
  '市场数据': /市场规模|市场份额|market size|TAM|SAM|SOM/i,
  '定价策略': /定价|价格|pricing|price|报价/i,
  '技术方案': /技术架构|技术方案|tech stack|architecture|系统设计/i,
  '财务数据': /财务|预算|成本|revenue|profit|ROI|利润/i,
  '时间计划': /时间线|里程碑|deadline|timeline|计划表|roadmap/i,
  '联系人信息': /联系人|负责人|contact|stakeholder|对接人/i,
}

// 任务类型推断
const TASK_TYPE_PATTERNS = {
  '营销方案': /营销|推广|marketing|campaign|品牌|brand/i,
  '商务谈判': /谈判|合同|合作|negotiate|contract|partnership/i,
  '产品设计': /产品|功能|需求|feature|PRD|product/i,
  '技术开发': /开发|代码|API|技术|code|develop/i,
  '数据分析': /数据|分析|报告|data|analysis|report|dashboard/i,
  '方案撰写': /方案|提案|proposal|解决方案|solution/i,
}

/**
 * 分析所有文件内容，返回洞察
 * @param {Array<{fileInfo, content}>} extractedFiles
 * @returns {Object} analysis 分析结果
 */
function analyze(extractedFiles) {
  const allText = extractedFiles.map(f => f.content).join('\n')

  // 推断任务类型
  const taskTypes = []
  for (const [type, pattern] of Object.entries(TASK_TYPE_PATTERNS)) {
    if (pattern.test(allText)) taskTypes.push(type)
  }

  // 检测已有信息类型
  const foundInfo = []
  const missingInfo = []
  for (const [infoType, pattern] of Object.entries(INFO_PATTERNS)) {
    if (pattern.test(allText)) {
      foundInfo.push(infoType)
    } else {
      missingInfo.push(infoType)
    }
  }

  // 推断优先文档（基于文件大小+类型权重）
  const prioritized = [...extractedFiles]
    .filter(f => f.content && !f.content.startsWith('['))
    .map(f => ({
      ...f,
      score: calcScore(f)
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)

  return {
    taskTypes: taskTypes.length > 0 ? taskTypes : ['通用任务'],
    foundInfo,
    missingInfo: missingInfo.slice(0, 5), // 只报前5个缺口，避免过于冗长
    priorityFiles: prioritized.map(f => f.fileInfo.relativePath)
  }
}

function calcScore(f) {
  let score = 0
  const { type, size } = f.fileInfo
  const content = f.content || ''

  // 文件类型权重
  const typeWeights = {
    document: 10,
    spreadsheet: 8,
    presentation: 8,
    data: 5,
    code: 3,
    other: 1
  }
  score += (typeWeights[type] || 1)

  // 文件大小适中的得分高（太小无内容，太大可能是附件）
  if (size > 5 * 1024 && size < 500 * 1024) score += 5
  if (size > 1024 && size <= 5 * 1024) score += 2

  // 内容中含关键词的加分
  const keywordCount = Object.values(INFO_PATTERNS)
    .filter(p => p.test(content)).length
  score += keywordCount * 3

  // 文件名包含关键词加分
  const name = f.fileInfo.name.toLowerCase()
  if (/方案|计划|报告|分析|需求|spec|plan|brief|report/.test(name)) score += 4
  if (/readme|overview|summary|简介|说明/.test(name)) score += 3

  return score
}

module.exports = { analyze }
