<template>
  <el-dialog
    :model-value="modelValue"
    title="导入政治面貌"
    width="min(850px, 94vw)"
    :close-on-click-modal="!busy"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <p class="import-help">上传 .xlsx 文件。学号请设为文本，姓名须与系统档案一致。</p>
    <p class="import-help">{{ POLITICAL_STATUS_OPTIONS.join('、') }}</p>
    <div class="import-actions">
      <el-upload
        ref="upload"
        :auto-upload="false"
        :show-file-list="false"
        :disabled="Boolean(busy)"
        :on-change="previewFile"
        accept=".xlsx"
      >
        <el-button type="primary" :loading="busy === 'preview'" :disabled="Boolean(busy)">选择文件并预览</el-button>
      </el-upload>
      <el-button link type="primary" :disabled="Boolean(busy)" @click="downloadTemplate">下载模板</el-button>
    </div>
    <el-alert v-if="errorMessage" :title="errorMessage" type="error" :closable="false" show-icon />
    <template v-if="rows.length">
      <p class="import-summary" aria-live="polite">
        <template v-if="applied">已更新 {{ counts.updated }} 条</template>
        <template v-else>可更新 {{ counts.ready }} 条</template>
        · 无需更新 {{ counts.unchanged }} 条 · 需要核对 {{ counts.invalid }} 条
      </p>
      <el-table :data="visibleRows" row-key="rowNumber" size="small" border>
        <el-table-column prop="rowNumber" label="Excel 行" width="78" />
        <el-table-column prop="studentId" label="学号" min-width="128" show-overflow-tooltip />
        <el-table-column prop="name" label="姓名" min-width="100" show-overflow-tooltip />
        <el-table-column label="原政治面貌" min-width="125">
          <template #default="{ row }">{{ row.currentPoliticalStatus || '—' }}</template>
        </el-table-column>
        <el-table-column label="拟填政治面貌" min-width="125">
          <template #default="{ row }">{{ row.politicalStatus || '—' }}</template>
        </el-table-column>
        <el-table-column prop="message" label="结果" min-width="140">
          <template #default="{ row }">
            <span :class="{ 'import-row-error': row.status === 'invalid' }">{{ row.message }}</span>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination
        v-if="rows.length > pageSize"
        v-model:current-page="page"
        :page-size="pageSize"
        :total="rows.length"
        layout="prev, pager, next"
        small
      />
    </template>
    <template #footer>
      <el-button :disabled="Boolean(busy)" @click="emit('update:modelValue', false)">关闭</el-button>
      <el-button
        v-if="!applied"
        type="primary"
        :disabled="Boolean(busy) || !counts.ready"
        :loading="busy === 'apply'"
        @click="applyPreview"
      >
        {{ counts.ready ? `确认更新 ${counts.ready} 条` : '确认更新' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
/* global defineProps, defineEmits */
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { updatePoliticalStatuses } from '@/api/student'
import { POLITICAL_STATUS_OPTIONS } from '@/constants/politicalStatus'
import { downloadExcel, readExcelObjects } from '@/utils/excel'

defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue', 'updated'])
const headers = ['学号', '姓名', '政治面貌']
const pageSize = 15
const page = ref(1)
const upload = ref()
const busy = ref('')
const errorMessage = ref('')
const rows = ref([])
const applied = ref(false)

const counts = computed(() => rows.value.reduce((summary, row) => {
  summary[row.status]++
  return summary
}, { ready: 0, unchanged: 0, invalid: 0, updated: 0 }))

const visibleRows = computed(() => {
  const sorted = [...rows.value].sort((a, b) => Number(b.status === 'invalid') - Number(a.status === 'invalid'))
  const start = (page.value - 1) * pageSize
  return sorted.slice(start, start + pageSize)
})

const downloadTemplate = async () => {
  try {
    await downloadExcel([headers], '政治面貌', '政治面貌导入模板.xlsx')
  } catch {
    ElMessage.error('下载模板失败')
  }
}

const previewFile = async ({ raw }) => {
  if (busy.value) return
  rows.value = []
  applied.value = false
  page.value = 1
  errorMessage.value = ''
  busy.value = 'preview'
  try {
    const entries = await readExcelObjects(raw, { requiredHeaders: headers, includeRowNumber: true })
    if (!entries.length) throw new Error('表格里没有可预览的数据')
    const response = await updatePoliticalStatuses(entries.map(entry => ({
      rowNumber: entry.rowNumber,
      studentId: entry['学号'],
      name: entry['姓名'],
      politicalStatus: entry['政治面貌']
    })))
    if (response.code !== 200 || !Array.isArray(response.data?.rows)) {
      throw new Error(response.msg || '无法预览导入')
    }
    rows.value = response.data.rows
  } catch (error) {
    errorMessage.value = error.message || '无法预览导入'
  } finally {
    upload.value?.clearFiles()
    busy.value = ''
  }
}

const applyPreview = async () => {
  if (busy.value || applied.value || !counts.value.ready) return
  busy.value = 'apply'
  errorMessage.value = ''
  try {
    const candidates = rows.value.filter(row => row.status === 'ready')
    const response = await updatePoliticalStatuses(candidates.map(row => ({
      rowNumber: row.rowNumber,
      studentId: row.studentId,
      name: row.name,
      politicalStatus: row.politicalStatus,
      expectedCurrentStatus: row.currentPoliticalStatus ?? null
    })), false)
    if (response.code !== 200 || !Array.isArray(response.data?.rows)) {
      throw new Error(response.msg || '无法导入政治面貌')
    }
    const appliedRows = new Map(response.data.rows.map(row => [row.rowNumber, row]))
    rows.value = rows.value.map(row => appliedRows.get(row.rowNumber) ?? row)
    applied.value = true
    page.value = 1
    emit('updated')
  } catch (error) {
    errorMessage.value = error.message || '无法导入政治面貌'
  } finally {
    busy.value = ''
  }
}
</script>

<style scoped>
.import-help {
  margin: 0 0 8px;
  color: var(--el-text-color-regular);
}

.import-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin: 16px 0;
}

.import-summary {
  margin: 16px 0 10px;
}

.import-row-error {
  color: var(--el-color-danger-dark-2);
}

:deep(.el-pagination) {
  margin-top: 12px;
}
</style>
