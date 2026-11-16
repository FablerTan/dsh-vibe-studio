/**
 * dsh-vibe-studio — tasks 能力 Model：HTTP 适配（只经 kernel requestEnvelope）
 *
 * 所有调用走 canonical 路径 <ROUTE_BASE>/tasks/...（INV-2）；client 不发第二套校验，
 * 参数形状与错误码以 host operation 契约为准（提案 0017 §5.3）。本文件不碰 React / DOM。
 */

/** 列表查询串（since / includeDeleted / project 都是 host 支持的读参数）。 */
function taskListPathOf(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const query = []
  if (settings.includeDeleted === true) query.push('includeDeleted=1')
  const since = asString(settings.since).trim()
  if (since !== '') query.push('since=' + encodeURIComponent(since))
  const project = asString(settings.project).trim()
  if (project !== '') query.push('project=' + encodeURIComponent(project))
  return TASKS_PATHS.list + (query.length === 0 ? '' : '?' + query.join('&'))
}

/** 读任务清单（只读；INV-5）。 */
async function fetchTaskList(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(taskListPathOf(settings), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取任务清单失败。',
  })
  return normalizeTaskList(value)
}

/** 读单条任务与最近活动（只读）。 */
async function fetchTaskItem(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const id = asString(settings.id).trim()
  if (id === '') throw apiErrorOf('缺少任务 id，无法读取任务详情。', 'INVALID_INPUT')
  const value = await requestEnvelope(TASKS_PATHS.item + '?id=' + encodeURIComponent(id), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取任务详情失败。',
  })
  return normalizeTaskItem(value)
}

/**
 * 按项目目录读技能清单（v0.66.0 / R-79，只读）：任务正文 `/` 检索的数据源。
 * 空目录在客户端先挡（不发请求）；host 读失败也回 200 + `skillsError`，这里仍按成功返回。
 * @param {{ projectPath?: string, fetchImpl?: Function, signal?: AbortSignal }} [options]
 * @returns {Promise<{ path: string, skills: Array<Record<string, string>>, skillsError: string }>}
 */
async function fetchTaskSkills(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const projectPath = asString(settings.projectPath).trim()
  if (projectPath === '') throw apiErrorOf('缺少项目目录，无法读取技能清单。', 'INVALID_INPUT')
  const value = await requestEnvelope(TASKS_PATHS.skills + '?project=' + encodeURIComponent(projectPath), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '读取项目技能失败。',
  })
  const record = asRecord(value) ?? {}
  return {
    path: asString(record.path),
    skills: normalizeSkillList(record.skills),
    skillsError: asString(record.skillsError),
  }
}

/** 新建（clientToken 幂等；created=false 表示命中既有任务）。 */
async function createTask(input, options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.create, {
    method: 'POST',
    body: input !== null && typeof input === 'object' ? input : {},
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '新建任务失败。',
  })
  const record = asRecord(value) ?? {}
  const task = normalizeTask(record.task)
  if (task === null) throw apiErrorOf('host 没有返回新建的任务；请重试。', 'INVALID_RESPONSE')
  return { task, created: record.created !== false }
}

/** 更新（只带发生变化的字段；revision 不匹配时 host 返回 409）。 */
async function updateTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.update, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision, patch: settings.patch ?? {} },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '保存任务失败。',
  })
  const task = normalizeTask(asRecord(value)?.task)
  if (task === null) throw apiErrorOf('host 没有返回更新后的任务；请重试。', 'INVALID_RESPONSE')
  return { task }
}

/** 移动状态组（同状态组由 ViewModel 先短路，不发请求）。 */
async function moveTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.move, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision, statusGroup: asString(settings.statusGroup) },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '移动任务失败。',
  })
  const task = normalizeTask(asRecord(value)?.task)
  if (task === null) throw apiErrorOf('host 没有返回移动后的任务；请重试。', 'INVALID_RESPONSE')
  return { task }
}

/** 软删除（host 回 { id, deletedAt }；revision 由本地按规则推进，详情以重拉为准）。 */
async function deleteTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.delete, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '删除任务失败。',
  })
  const record = asRecord(value) ?? {}
  return {
    id: asString(record.id),
    deletedAt: asString(record.deletedAt),
    revision: Number.isInteger(record.revision) && record.revision > 0 ? record.revision : null,
  }
}


/** 手动派单（R-26）：建 DSH 会话 + 投递任务简报；失败不改任务（host 语义）。 */
async function handoffTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.handoff, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '派单失败。',
  })
  const record = asRecord(value) ?? {}
  const task = normalizeTask(record.task)
  if (task === null) throw apiErrorOf('host 没有返回派单后的任务；请重试。', 'INVALID_RESPONSE')
  return { task, session: normalizeHandoffSession(record.session) }
}

/** 暂停 / 继续自动派单（进程内开关；host 返回最新 dispatch 元信息）。 */
async function setDispatchPaused(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.dispatch, {
    method: 'POST',
    body: { paused: settings.paused === true },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '切换派单状态失败。',
  })
  const record = asRecord(value) ?? {}
  return normalizeDispatch(record.dispatch)
}

/** 工作树预检（只读）：返回 host 的 check 结果（clean / conflictFiles / targetBranch…）。 */
async function preflightTaskMerge(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const id = asString(settings.id).trim()
  if (id === '') throw apiErrorOf('缺少任务 id，无法预检合并。', 'INVALID_INPUT')
  const value = await requestEnvelope(TASKS_PATHS.mergePreflight + '?id=' + encodeURIComponent(id), {
    method: 'GET',
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '合并预检失败。',
  })
  const record = asRecord(value) ?? {}
  const task = normalizeTask(record.task)
  if (task === null) throw apiErrorOf('host 没有返回任务；请重试。', 'INVALID_RESPONSE')
  return { task, check: normalizeMergeCheck(record.check) }
}

/** 手动合并到源检出当前分支（R-32）：冲突时 host 已 --abort，task.mergeStatus=conflict。 */
async function mergeTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.merge, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '合并失败。',
  })
  const record = asRecord(value) ?? {}
  const task = normalizeTask(record.task)
  if (task === null) throw apiErrorOf('host 没有返回合并后的任务；请重试。', 'INVALID_RESPONSE')
  // R-81：合并成功时 host 会顺带在源检出跑 integrate；老 host 没有这个字段 = 未尝试。
  return { task, check: normalizeMergeCheck(record.check), integrate: normalizeIntegrate(record.integrate) }
}

/** 合并后回收本插件创建的工作树 / 分支（R-32）。 */
async function reclaimTaskWorktree(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.reclaim, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '回收工作树失败。',
  })
  const task = normalizeTask(asRecord(value)?.task)
  if (task === null) throw apiErrorOf('host 没有返回回收后的任务；请重试。', 'INVALID_RESPONSE')
  return { task }
}

/** 冲突态人工开复核会话（R-32）：只在用户点击后调用。 */
async function reviewTaskConflict(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.review, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '开复核会话失败。',
  })
  const record = asRecord(value) ?? {}
  const task = normalizeTask(record.task)
  if (task === null) throw apiErrorOf('host 没有返回任务；请重试。', 'INVALID_RESPONSE')
  return { task, session: normalizeHandoffSession(record.session) }
}

/** 恢复软删除（host 回 { task }）。 */
async function restoreTask(options) {
  const settings = options !== null && typeof options === 'object' ? options : {}
  const value = await requestEnvelope(TASKS_PATHS.restore, {
    method: 'POST',
    body: { id: asString(settings.id), revision: settings.revision },
    fetchImpl: settings.fetchImpl,
    signal: settings.signal,
    failureMessage: '恢复任务失败。',
  })
  const task = normalizeTask(asRecord(value)?.task)
  if (task === null) throw apiErrorOf('host 没有返回恢复后的任务；请重试。', 'INVALID_RESPONSE')
  return { task }
}
