const { test } = require('node:test')
const assert = require('node:assert/strict')
const catalog = require('../src/utils/data.json')
const { loadBindings, readSource } = require('./helpers/sourceHarness')

const regionOptions = code => Object.entries(catalog[code] || {}).map(([value, label]) => {
  const children = regionOptions(value)
  return children.length ? { value, label, children } : { value, label }
})

const regionData = regionOptions('86')
const regionBindings = [
  'buildTaskRegionOptions', 'taskRegionOptions', 'normalizeRegionLabel', 'getRegionCodePath',
  'needsRegionReselection', 'getRegionFieldValue'
]
const plain = value => JSON.parse(JSON.stringify(value))

test('same-name districts are distinguishable while the stored label and code path stay usable', () => {
  const { taskRegionOptions, getRegionCodePath, getRegionFieldValue, needsRegionReselection } =
    loadBindings('views/Daily.vue', regionBindings, { regionData })
  const nantong = taskRegionOptions.find(item => item.value === '320000').children.find(item => item.value === '320600')
  const districts = nantong.children.filter(item => item.label.startsWith('崇川区'))
  assert.deepEqual(plain(districts.map(({ label }) => label)), ['崇川区（320602）', '崇川区（320613）'])
  assert.match(readSource('views/Daily.vue'), /:options="taskRegionOptions"/)

  const selected = getRegionFieldValue(['320000', '320600', '320613'])
  assert.deepEqual(plain(selected), { codes: ['320000', '320600', '320613'], label: '江苏省/南通市/崇川区' })
  assert.deepEqual(plain(getRegionCodePath(selected)), plain(selected.codes))
  assert.ok(needsRegionReselection('江苏省/南通市/崇川区'))
})

test('the student picker keeps nine-digit street codes from the region catalog', () => {
  const { getRegionCodePath, getRegionFieldValue } = loadBindings('views/Daily.vue', regionBindings, { regionData })
  const label = '广东省/东莞市/东城街道'
  const codes = getRegionCodePath(label)
  assert.deepEqual(plain(codes), ['440000', '441900', '441900003'])
  assert.deepEqual(plain(getRegionFieldValue(codes)), { codes: plain(codes), label })
})

test('reopening and submitting a spaced legacy region uses the same conditions throughout', async () => {
  const currentTask = { value: {} }
  const submitForm = {}
  const submitDialogVisible = { value: false }
  const submitted = []
  const warningMessages = []
  const oldContent = {
    去向: '湖北省 / 武汉市 / 洪山区',
    联系人: '测试联系人',
    隐藏字段: '旧值'
  }
  const { openSubmit, shouldShowField, setRegionFieldValue, handleSubmitTask } = loadBindings('views/Daily.vue', [
    ...regionBindings, 'matchesFieldCondition', 'shouldShowField', 'setRegionFieldValue',
    'handleFieldChange', 'openSubmit', 'handleSubmitTask'
  ], {
    currentTask, submitForm, submitDialogVisible, regionData,
    taskSubmissionUploading: { value: false },
    taskSubmitting: { value: false },
    taskDateError: () => '',
    moduleKey: { value: 'tasks' },
    loadActiveTasks: () => {},
    ElMessage: { warning: message => warningMessages.push(message), error: message => assert.fail(message), success: () => {} },
    getMyDailyTaskSubmission: async () => ({ code: 200, data: { content: JSON.stringify(oldContent) } }),
    submitDailyTask: async payload => {
      submitted.push(JSON.parse(payload.content))
      return { code: 200 }
    }
  })

  await openSubmit({ id: 'daily-task', fields: [
    { fieldName: '去向', fieldType: 'region', required: true },
    { fieldName: '联系人', fieldType: 'text', conditionalField: '去向', conditionalValue: '湖北省/武汉市/洪山区', required: true },
    { fieldName: '报备方式', fieldType: 'text', conditionalField: '去向', conditionalValue: '湖北省 / 武汉市 / 洪山区' },
    { fieldName: '隐藏字段', fieldType: 'text', conditionalField: '去向', conditionalValue: '湖北省/武汉市/江夏区' }
  ] })
  assert.deepEqual(plain(currentTask.value.fields.filter(shouldShowField).map(field => field.fieldName)),
    ['去向', '联系人', '报备方式'])

  await handleSubmitTask()
  assert.deepEqual(submitted, [{
    去向: { codes: ['420000', '420100', '420111'], label: '湖北省/武汉市/洪山区' },
    联系人: '测试联系人',
    报备方式: ''
  }])
  assert.deepEqual(warningMessages, [])

  setRegionFieldValue(currentTask.value.fields[0], ['420000', '420100', '420111'])
  assert.equal(submitForm.fieldData.联系人, '测试联系人')
  setRegionFieldValue(currentTask.value.fields[0], ['420000', '420100', '420115'])
  assert.equal(submitForm.fieldData.联系人, '')
})
