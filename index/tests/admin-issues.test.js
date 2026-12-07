const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readSource: read, loadBindings: handlers } = require('./helpers/sourceHarness')

test('first-login password change sends the grant and new password via POST', () => {
  const { changeInitialPassword } = handlers('api/student.js', ['changeInitialPassword'], { request: config => config })
  const config = changeInitialPassword('short-lived-grant', 'new-password')
  assert.equal(config.url, '/student/change-initial-password')
  assert.equal(config.method, 'post')
  assert.deepEqual({ ...config.data }, { passwordChangeToken: 'short-lived-grant', newPassword: 'new-password' })
})

test('dashboard approval submits the business ID, decision and rejection reason', async () => {
  const calls = []
  const busy = { value: [] }
  const actions = handlers('views/admin/Dashboard.vue', ['submitApproval'], {
    auditingIds: busy,
    ElMessageBox: { confirm: async () => {}, prompt: async () => ({ value: ' 补充材料 ' }) },
    ElMessage: { success() {}, error: message => calls.push(['error', message]) },
    auditLeaveRequest: async (...args) => { calls.push(args); return { code: 200 } },
    thoughtReportApi: {}, partyCourseApi: {}, volunteerServiceApi: {}, partyApplicationApi: {},
    loadStatistics: async () => calls.push('refresh'),
    window: { dispatchEvent: () => calls.push('counters') }, Event: class {}
  })
  const approval = { id: 'leave_db-id', dataId: 'db-id', dataType: 'leave', title: '请假申请' }
  await actions.submitApproval(approval, true)
  await actions.submitApproval(approval, false)
  assert.deepEqual(calls.filter(Array.isArray), [['db-id', 'approved', ''], ['db-id', 'rejected', '补充材料']])
  assert.equal(busy.value.length, 0)
})

test('dashboard approval links open the matching record in its business page', () => {
  const destinations = []
  const { openApproval } = handlers('views/admin/Dashboard.vue', ['approvalRoutes', 'approvalTabs', 'openApproval'], {
    router: { push: target => destinations.push(target) },
    ElMessage: { warning: message => assert.fail(message) }
  })
  for (const [type, path, tab] of [
    ['leave', '/admin/daily/leave'],
    ['partyApplication', '/admin/party/management', 'application'],
    ['thoughtReport', '/admin/party/management', 'report'],
    ['partyCourse', '/admin/party/management', 'course'],
    ['volunteerService', '/admin/daily/volunteer', 'service'],
    ['competition', '/admin/innovation/competitions/list'],
    ['project', '/admin/innovation/projects/list'],
    ['paper', '/admin/innovation/papers/list'],
    ['patent', '/admin/innovation/patents/list']
  ]) {
    openApproval({ dataType: type, dataId: 'record-id' })
    assert.equal(destinations.at(-1).path, path)
    assert.equal(destinations.at(-1).query.approvalId, 'record-id')
    assert.equal(destinations.at(-1).query.approvalTab, tab)
  }
})

test('daily approval deep link opens the matching row after data loads', () => {
  const opened = [], warnings = []
  const { openLinkedReview } = handlers('views/admin/DailyControl.vue', ['openedApprovalId', 'openLinkedReview'], {
    route: { query: { approvalId: 'db-id' } },
    allRows: { leave: [{ id: 'db-id', reason: '事假' }] },
    openReview: row => opened.push(row.id),
    ElMessage: { warning: message => warnings.push(message) }
  })
  openLinkedReview('leave')
  openLinkedReview('leave')
  assert.deepEqual(opened, ['db-id'])
  assert.deepEqual(warnings, [])
})

test('competition dictionary combines actual level/status fields before pagination', () => {
  const tableData = { value: [] }
  const pagination = { current: 1, size: 1 }
  const actions = handlers('views/admin/innovation/CompetitionDict.vue', ['filterAndPaginate'], {
    allData: { value: [
      { competitionName: '数学竞赛', competitionLevel: '重点赛事', competitionStatus: '启用' },
      { competitionName: '编程竞赛', competitionLevel: '重大赛事', competitionStatus: '启用' },
      { competitionName: '编程竞赛', competitionLevel: '重大赛事', competitionStatus: '禁用' }
    ] }, searchForm: { name: '竞赛', level: '重大赛事', status: '启用' }, pagination, tableData
  })
  actions.filterAndPaginate()
  assert.equal(pagination.total, 1)
  assert.equal(tableData.value[0].competitionName, '编程竞赛')
})

test('approval locks before confirmation and releases the lock on cancellation', async () => {
  let cancel, confirmations = 0, writes = 0
  const busy = { value: [] }
  const actions = handlers('views/admin/Dashboard.vue', ['submitApproval'], {
    auditingIds: busy,
    ElMessageBox: { confirm: () => { confirmations++; return new Promise((_, reject) => { cancel = reject }) } },
    ElMessage: { error: message => assert.fail(message) },
    auditLeaveRequest: () => { writes++ }
  })
  const approval = { id: 'leave_fixture', dataId: 'fixture', dataType: 'leave' }
  const first = actions.submitApproval(approval, true)
  await actions.submitApproval(approval, true)
  assert.equal(confirmations, 1)
  cancel('cancel')
  await first
  assert.equal(writes, 0)
  assert.equal(busy.value.length, 0)
})

test('internship saves multiselect values as strings and blank dates as null', async () => {
  let payload
  const form = { technologyStack: ['Java', 'Python'], frameworks: ['Spring'], databases: [],
    cloudPlatforms: [], developmentTools: ['Git'], startDate: '2026-10-18', endDate: '' }
  const actions = handlers('views/admin/InternshipList.vue', ['handleSubmit'], {
    form, formRef: { value: { validate: async () => true } },
    addInternship: async data => { payload = data; return { code: 200 } },
    ElMessage: { success() {}, error: message => assert.fail(message) },
    dialogVisible: { value: true }, loadInternshipList() {}, loadStatistics() {}
  })
  await actions.handleSubmit()
  assert.equal(payload.technologyStack, 'Java,Python')
  assert.equal(payload.frameworks, 'Spring')
  assert.equal(payload.endDate, null)
  assert.equal(payload.startDate, '2026-10-18T00:00:00.000Z')
  assert.deepEqual(form.technologyStack, ['Java', 'Python'])
})

test('invalid activity deadlines stop before creating a task', async () => {
  let warnings = 0, writes = 0
  const form = { title: '活动', activityTime: '2026-11-01T10:00:00', location: '教室',
    taskMode: 'create', taskDeadline: '2026-11-01T10:00:00' }
  const actions = handlers('views/admin/ActivityManagement.vue', ['handleCreateActivity'], {
    activityForm: form, activityAttachmentUploading: { value: false },
    createDailyTask: async () => { writes++ }, createActivity: async () => { writes++ },
    ElMessage: { warning: () => { warnings++ } }
  })
  await actions.handleCreateActivity()
  form.taskDeadline = '2026-10-31T10:00:00'
  await actions.handleCreateActivity()
  assert.equal(warnings, 2)
  assert.equal(writes, 0)
})

test('publishing trims field names and their date and conditional references together', async () => {
  let saved
  const form = { title: ' 任务 ', type: ' 信息填写 ', fields: [
    { fieldName: ' 离校时间 ', fieldType: 'date', required: true },
    { fieldName: ' 返校时间 ', fieldType: 'date', notBeforeField: ' 离校时间 ', required: true },
    { fieldName: ' 说明 ', fieldType: 'text', conditionalField: ' 离校时间 ', conditionalValue: ' 示例 ' }
  ] }
  const actions = handlers('views/admin/DailyControl.vue', ['handleCreateTask'], {
    taskForm: form, taskFormRef: { value: { validate: async () => true } },
    taskAttachmentUploading: { value: false },
    createDailyTask: async data => { saved = data; return { code: 200 } },
    ElMessage: { success() {}, warning: message => assert.fail(message), error: message => assert.fail(message) },
    closeTaskDialog() {}, loadTasks() {}
  })
  await actions.handleCreateTask()
  assert.equal(saved.title, '任务')
  assert.equal(saved.fields[0].fieldName, '离校时间')
  assert.equal(saved.fields[1].notBeforeField, '离校时间')
  assert.equal(saved.fields[2].conditionalField, '离校时间')
  assert.equal(saved.fields[2].conditionalValue, '示例')
})

test('Excel utility reads actual XLSX first-sheet rows with read-excel-file v9', async () => {
  const { default: writeExcel } = await import('write-excel-file/node')
  const bytes = await writeExcel([
    [{ value: '学号', type: String }, { value: '成绩', type: String }],
    [{ value: '10240001', type: String }, { value: 92, type: Number }]
  ]).toBuffer()
  const source = read('utils/excel.js').replace("import('read-excel-file/browser')", 'load()')
  const readExcel = new Function('load', source.replace(/export /g, '') + '\nreturn readExcelObjects')(
    () => import('read-excel-file/node'))
  const records = await readExcel(bytes)
  assert.equal(records.length, 1)
  assert.equal(records[0]['学号'], '10240001')
  assert.equal(records[0]['成绩'], '92')
})

test('political status import requires three unique headers and retains worksheet row numbers', async () => {
  const { default: writeExcel } = await import('write-excel-file/node')
  const headers = ['学号', '姓名', '政治面貌']
  const cells = values => values.map(value => ({ value, type: String }))
  const workbook = rows => writeExcel(rows.map(cells)).toBuffer()
  const source = read('utils/excel.js').replace("import('read-excel-file/browser')", 'load()')
  const readExcel = new Function('load', source.replace(/export /g, '') + '\nreturn readExcelObjects')(
    () => import('read-excel-file/node'))
  const options = { requiredHeaders: headers, includeRowNumber: true }
  const records = await readExcel(await workbook([
    headers, ['00123', '示例甲', '中共党员'], [], ['00124', '示例乙', '群众']
  ]), options)
  assert.deepEqual(records.map(row => [row.rowNumber, row['学号']]), [[2, '00123'], [4, '00124']])
  await assert.rejects(readExcel(await workbook([
    ['学号', '学号', '姓名', '政治面貌'], ['00123', '00124', '示例甲', '中共党员']
  ]), options), /第一行应包含且只出现一次/)
})

test('political status import writes only reviewed rows and round-trips the original status', async () => {
  const ready = { rowNumber: 2, studentId: '00123', name: '示例甲', politicalStatus: '中共党员', currentPoliticalStatus: null, status: 'ready' }
  const invalid = { rowNumber: 4, studentId: '00124', name: '示例乙', politicalStatus: '', status: 'invalid' }
  const rows = { value: [ready, invalid] }
  const calls = []
  const emitted = []
  const { applyPreview } = handlers('components/PoliticalStatusImportDialog.vue', ['applyPreview'], {
    rows, busy: { value: '' }, applied: { value: false }, counts: { value: { ready: 1 } },
    page: { value: 2 }, errorMessage: { value: '' },
    updatePoliticalStatuses: async (...args) => {
      calls.push(args)
      return { code: 200, data: { rows: [{ ...ready, status: 'updated' }] } }
    },
    emit: event => emitted.push(event)
  })
  await applyPreview()
  await applyPreview()
  assert.equal(calls.length, 1)
  assert.equal(calls[0][1], false)
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0][0])), [{
    rowNumber: 2, studentId: '00123', name: '示例甲', politicalStatus: '中共党员', expectedCurrentStatus: null
  }])
  assert.deepEqual(rows.value.map(row => row.status), ['updated', 'invalid'])
  assert.deepEqual(emitted, ['updated'])
})
