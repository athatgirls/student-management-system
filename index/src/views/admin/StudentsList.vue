<template>
  <div class="students-list">
    <div class="students-layout">
      <!-- 左侧年级边栏 -->
      <div class="grade-sidebar">
        <div class="grade-header">
          <h3>年级管理</h3>
          <el-tag type="info">年级手动填写</el-tag>
          <el-button type="primary" size="small" @click="openAddGradeDialog">添加年级</el-button>
        </div>
        <div class="grade-list">
          <div 
            class="grade-item"
            :class="{ active: selectedGrade === '' }"
            @click="selectGrade('')"
          >
            <span>全部学生</span>
          </div>
          <div 
            v-for="grade in gradeList" 
            :key="grade"
            class="grade-item"
            :class="{ active: selectedGrade === grade }"
            @click="selectGrade(grade)"
          >
            <span>{{ grade }}</span>
            <span class="grade-item-right">
              <el-badge 
                :value="getGradeStudentCount(grade)" 
                :max="Number.MAX_SAFE_INTEGER"
                class="grade-badge"
              />
              <el-icon
                class="grade-remove"
                title="删除年级"
                @click.stop="handleDeleteGrade(grade)"
              >
                <Delete />
              </el-icon>
            </span>
          </div>
        </div>
      </div>

      <!-- 主内容区 -->
      <div class="main-content">
        <el-card>
      <template #header>
        <div class="card-header">
          <span>学生管理</span>
          <div class="header-btns">
            <el-button 
              type="warning" 
              :disabled="!selectedGrade"
              @click="showBatchStatusDialog = true"
            >
              批量修改状态
            </el-button>
            <el-button 
              type="danger" 
              :disabled="selectedStudents.length === 0"
              @click="handleBatchDelete"
            >
              批量删除 ({{ selectedStudents.length }})
            </el-button>
            <el-button
              type="warning"
              :disabled="selectedStudents.length === 0"
              @click="showBatchMajorDialog = true"
            >
              批量修改专业 ({{ selectedStudents.length }})
            </el-button>
            <el-button 
              type="success" 
              @click="handleImport"
              :disabled="!selectedGrade"
            >
              导入学生
            </el-button>
            <el-button @click="showPoliticalStatusImport = true">导入政治面貌</el-button>
            <el-button type="primary" @click="handleAdd">添加学生</el-button>
          </div>
        </div>
      </template>
      
      <!-- 搜索栏 -->
      <div class="search-bar">
        <el-row :gutter="isMobile ? 0 : 20">
          <el-col :xs="24" :sm="12" :md="6" :lg="6">
            <el-input
              v-model="searchForm.name"
              placeholder="请输入学生姓名"
              clearable
              @keyup.enter="handleSearch"
            />
          </el-col>
          <el-col :xs="24" :sm="12" :md="6" :lg="6">
            <el-input
              v-model="searchForm.studentId"
              placeholder="请输入学号"
              clearable
              @keyup.enter="handleSearch"
            />
          </el-col>
          <el-col :xs="24" :sm="12" :md="6" :lg="6">
            <div class="major-field">
              <el-select v-model="searchForm.major" placeholder="请选择专业" clearable style="width: 100%">
                <el-option v-for="major in majorOptions" :key="major" :label="major" :value="major" />
              </el-select>
              <el-button type="primary" link @click="showMajorManageDialog = true">管理专业</el-button>
            </div>
          </el-col>
          <el-col :xs="24" :sm="24" :md="6" :lg="6">
            <div :class="isMobile ? 'mobile-button-group' : ''">
              <el-button type="primary" @click="handleSearch" class="search-btn">搜索</el-button>
              <el-button @click="handleReset" class="reset-btn">重置</el-button>
            </div>
          </el-col>
        </el-row>
      </div>
      
      <!-- 学生列表 -->
      <div class="table-wrapper" :class="{ 'mobile-table': isMobile }">
      <el-table
        ref="tableRef"
        :data="students"
        v-loading="loading"
          :style="isMobile ? 'min-width: 500px;' : 'width: 100%'"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" :width="isMobile ? 50 : 55" :class-name="isMobile ? 'hidden-mobile' : ''" />
        <el-table-column prop="studentId" label="学号" :width="isMobile ? 130 : 120" class-name="col-student-id" show-overflow-tooltip />
        <el-table-column prop="name" label="姓名" :width="isMobile ? 80 : 100" class-name="col-name" show-overflow-tooltip />
        <el-table-column label="政治面貌" width="128">
          <template #default="{ row }">
            <el-button link type="primary" :aria-label="`编辑 ${row.name} 的政治面貌`" @click="editPoliticalStatus(row)">
              {{ row.politicalStatus || '未设置' }}
            </el-button>
          </template>
        </el-table-column>
        <el-table-column prop="major" label="专业" :min-width="isMobile ? 0 : 150" :class-name="isMobile ? 'hidden-mobile' : ''" show-overflow-tooltip />
        <el-table-column prop="grade" label="年级" :width="isMobile ? 70 : 100" class-name="col-grade" />
        <el-table-column prop="className" label="班级" :min-width="isMobile ? 0 : 120" :class-name="isMobile ? 'hidden-mobile' : ''" />
        <el-table-column prop="dormitory" label="宿舍" :min-width="isMobile ? 0 : 120" :class-name="isMobile ? 'hidden-mobile' : ''" show-overflow-tooltip />
        <el-table-column prop="gender" label="性别" :width="isMobile ? 50 : 60" class-name="col-gender" />
        <el-table-column prop="age" label="年龄" :min-width="isMobile ? 0 : 60" :class-name="isMobile ? 'hidden-mobile' : ''" />
        <el-table-column prop="phone" label="手机号" :min-width="isMobile ? 0 : 130" :class-name="isMobile ? 'hidden-mobile' : ''" show-overflow-tooltip />
        <el-table-column prop="email" label="邮箱" :min-width="isMobile ? 0 : 200" :class-name="isMobile ? 'hidden-mobile' : ''" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" :width="isMobile ? 60 : 80" class-name="col-status">
          <template #default="scope">
            <el-tag :type="scope.row.status === '在读' ? 'success' : 'info'" :size="isMobile ? 'small' : 'default'">
              {{ scope.row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="操作" :width="isMobile ? 120 : 280" fixed="right">
          <template #default="scope">
            <el-button 
              v-if="!isMobile"
              size="small" 
              @click="handleEdit(scope.row)"
            >编辑</el-button>
            <el-button 
              v-if="!isMobile"
              size="small" 
              type="warning" 
              @click="handleResetPassword(scope.row)"
            >重置密码</el-button>
            <el-button 
              v-if="!isMobile"
              size="small" 
              type="danger" 
              @click="handleDelete(scope.row)"
            >删除</el-button>
            <el-dropdown v-else @command="(cmd) => handleMobileAction(cmd, scope.row)">
              <el-button size="small" type="primary">
                操作<el-icon class="el-icon--right"><arrow-down /></el-icon>
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="edit">编辑</el-dropdown-item>
                  <el-dropdown-item command="resetPassword">重置密码</el-dropdown-item>
                  <el-dropdown-item command="delete" divided>删除</el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </template>
        </el-table-column>
      </el-table>
      </div>
      
      <!-- 分页 -->
      <div class="pagination">
        <el-pagination
          :current-page="pagination.currentPage"
          :page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </el-card>
      </div>
    </div>
    
    <!-- 添加/编辑对话框 -->
    <el-dialog
      v-model="dialogVisible"
      :title="dialogTitle"
      width="800px"
      @close="handleDialogClose"
    >
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="100px"
      >
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="学号" prop="studentId">
              <el-input v-model="form.studentId" placeholder="请输入学号" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="name">
              <el-input v-model="form.name" placeholder="请输入姓名" />
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="性别" prop="gender">
              <el-select v-model="form.gender" placeholder="请选择性别">
                <el-option label="男" value="男" />
                <el-option label="女" value="女" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年龄" prop="age">
              <el-input-number v-model="form.age" :min="0" :max="100" />
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="专业" prop="major">
              <div class="major-field">
                <el-select v-model="form.major" placeholder="请选择专业" style="width: 100%">
                  <el-option v-for="major in majorOptions" :key="major" :label="major" :value="major" />
                </el-select>
                <el-button type="primary" link @click="showMajorManageDialog = true">管理专业</el-button>
              </div>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="年级" prop="grade">
              <el-select v-model="form.grade" placeholder="请选择年级" style="width: 100%">
                <el-option v-for="grade in gradeList" :key="grade" :label="grade" :value="grade" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="班级" prop="className">
              <el-input v-model="form.className" placeholder="请输入班级" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="手机号" prop="phone">
              <el-input v-model="form.phone" placeholder="请输入手机号" />
            </el-form-item>
          </el-col>
        </el-row>
        
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="请输入邮箱" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="宿舍信息" prop="dormitory">
              <el-input v-model="form.dormitory" placeholder="如：南苑 3 栋 502" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="20">
           <el-col :span="12">
             <el-form-item label="状态" prop="status">
               <el-select v-model="form.status" placeholder="请选择状态" @change="handleStatusChange">
                 <el-option label="在读" value="在读" />
                 <el-option label="毕业" value="毕业" />
                 <el-option label="休学" value="休学" />
               </el-select>
             </el-form-item>
           </el-col>
         </el-row>
         
         <el-form-item 
           v-if="form.status && form.status !== '在读'"
           label="状态备注" 
           prop="statusRemark"
           :rules="form.status !== '在读' ? [{ required: true, message: '请输入状态备注', trigger: 'blur' }] : []"
         >
           <el-input 
             v-model="form.statusRemark" 
             type="textarea" 
             :rows="3"
             placeholder="请输入状态备注信息（必填）"
           />
         </el-form-item>
         
         <el-form-item label="密码" prop="password" v-if="!form.id">
           <el-input v-model="form.password" type="password" placeholder="请输入密码" />
         </el-form-item>
      </el-form>
      
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="dialogVisible = false">取消</el-button>
          <el-button type="primary" @click="handleSubmit">确定</el-button>
        </span>
      </template>
    </el-dialog>
    
    <!-- 导入学生对话框 -->
    <el-dialog
      v-model="showImportDialog"
      title="导入学生"
      width="500px"
    >
      <el-alert
        v-if="selectedGrade"
        :title="`将导入到：${selectedGrade}`"
        type="info"
        :closable="false"
        style="margin-bottom: 20px;"
      />
      <el-form :model="importForm" label-width="100px">
        <el-form-item label="选择文件" required>
          <el-upload
            ref="uploadRef"
            action="#"
            :auto-upload="false"
            :show-file-list="true"
            :on-change="handleFileChange"
            accept=".xlsx,.xls"
            :limit="1"
          >
            <template #trigger>
              <el-button type="primary">选择Excel文件</el-button>
            </template>
            <template #tip>
              <div class="el-upload__tip">
                只能上传 .xlsx 或 .xls 文件，需包含"学号"和"姓名"列；可选"专业"、"年级"、"班级"列
              </div>
            </template>
          </el-upload>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="showImportDialog = false">取消</el-button>
          <el-button 
            type="primary" 
            @click="handleImportSubmit"
            :disabled="!selectedGrade || !importForm.file"
            :loading="importLoading"
          >
            确定导入
          </el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 添加年级对话框 -->
    <el-dialog
      v-model="showAddGradeDialog"
      title="添加年级"
      width="420px"
    >
      <el-form label-width="90px" @submit.prevent>
        <el-form-item label="年级名称" required>
          <el-input
            v-model="newGradeName"
            placeholder="如 2027级（只填 2027 会自动补“级”）"
            clearable
            @keyup.enter="handleAddGrade"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="showAddGradeDialog = false">取消</el-button>
          <el-button type="primary" :loading="addGradeLoading" @click="handleAddGrade">确定</el-button>
        </span>
      </template>
    </el-dialog>

     <!-- 批量修改状态对话框 -->
     <el-dialog
       v-model="showBatchStatusDialog"
       title="批量修改状态"
       width="500px"
     >
       <el-alert
         v-if="selectedGrade"
         :title="`将修改 ${selectedGrade} 所有学生的状态`"
         type="info"
         :closable="false"
         style="margin-bottom: 20px;"
       />
       <el-form :model="batchStatusForm" label-width="100px">
         <el-form-item label="新状态" required>
           <el-select v-model="batchStatusForm.status" placeholder="请选择状态" @change="handleBatchStatusChange" style="width: 100%">
             <el-option label="在读" value="在读" />
             <el-option label="毕业" value="毕业" />
             <el-option label="休学" value="休学" />
           </el-select>
         </el-form-item>
         <el-form-item 
           v-if="batchStatusForm.status && batchStatusForm.status !== '在读'"
           label="状态备注" 
           required
         >
           <el-input 
             v-model="batchStatusForm.statusRemark" 
             type="textarea" 
             :rows="4"
             placeholder="请输入状态备注信息（必填）"
           />
         </el-form-item>
       </el-form>
       <template #footer>
         <span class="dialog-footer">
           <el-button @click="showBatchStatusDialog = false">取消</el-button>
           <el-button 
             type="primary" 
             @click="handleBatchStatusSubmit"
             :disabled="!batchStatusForm.status || (batchStatusForm.status !== '在读' && !batchStatusForm.statusRemark)"
             :loading="batchStatusLoading"
           >
             确定修改
           </el-button>
         </span>
       </template>
     </el-dialog>

     <!-- 批量修改专业对话框 -->
     <el-dialog
       v-model="showBatchMajorDialog"
       title="批量修改专业"
       width="500px"
     >
       <el-alert
         :title="`将修改选中的 ${selectedStudents.length} 名学生的专业`"
         type="info"
         :closable="false"
         style="margin-bottom: 20px;"
       />
       <el-form :model="batchMajorForm" label-width="100px">
         <el-form-item label="新专业" required>
           <div class="major-field">
             <el-select v-model="batchMajorForm.major" placeholder="请选择专业" style="width: 100%">
               <el-option v-for="major in majorOptions" :key="major" :label="major" :value="major" />
             </el-select>
             <el-button type="primary" link @click="showMajorManageDialog = true">管理专业</el-button>
           </div>
         </el-form-item>
       </el-form>
       <template #footer>
         <span class="dialog-footer">
           <el-button @click="showBatchMajorDialog = false">取消</el-button>
           <el-button
             type="primary"
             :disabled="!batchMajorForm.major"
             :loading="batchMajorLoading"
             @click="handleBatchMajorSubmit"
           >
             确定修改
           </el-button>
         </span>
       </template>
     </el-dialog>

     <el-dialog
       v-model="showPoliticalStatusEditor"
       title="编辑政治面貌"
       width="min(440px, 94vw)"
       :close-on-click-modal="!savingPoliticalStatus"
       :close-on-press-escape="!savingPoliticalStatus"
       :show-close="!savingPoliticalStatus"
     >
       <p>{{ politicalStatusStudent?.name }}（{{ politicalStatusStudent?.studentId }}）</p>
       <el-form label-width="100px" @submit.prevent="savePoliticalStatus">
         <el-form-item label="政治面貌">
           <el-select v-model="newPoliticalStatus" placeholder="请选择政治面貌" :disabled="savingPoliticalStatus" style="width: 100%">
             <el-option v-for="status in POLITICAL_STATUS_OPTIONS" :key="status" :label="status" :value="status" />
           </el-select>
         </el-form-item>
       </el-form>
       <template #footer>
         <el-button :disabled="savingPoliticalStatus" @click="showPoliticalStatusEditor = false">取消</el-button>
         <el-button
           type="primary"
           :loading="savingPoliticalStatus"
           :disabled="!POLITICAL_STATUS_OPTIONS.includes(newPoliticalStatus)"
           @click="savePoliticalStatus"
         >保存</el-button>
       </template>
     </el-dialog>
     <PoliticalStatusImportDialog
       v-if="showPoliticalStatusImport"
       v-model="showPoliticalStatusImport"
       @updated="loadStudents"
     />
     <MajorManageDialog v-model:visible="showMajorManageDialog" @changed="loadMajors" />
    </div>
  </template>

<script setup>
import { ref, reactive, onMounted, computed, onUnmounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { ArrowDown, Delete } from '@element-plus/icons-vue'
import { getStudentList, createStudent, updateStudent, deleteStudent, importStudents, batchDeleteStudents, getAllGrades, batchUpdateStatus, batchUpdateMajor, resetStudentPassword, updatePoliticalStatuses } from '@/api/student'
import { createGrade, deleteGradeByName } from '@/api/grade'
import { getMajors } from '@/api/major'
import MajorManageDialog from '@/components/MajorManageDialog.vue'
import PoliticalStatusImportDialog from '@/components/PoliticalStatusImportDialog.vue'
import { POLITICAL_STATUS_OPTIONS } from '@/constants/politicalStatus'
import { isPreviewMode } from '@/utils/previewMode'

const loading = ref(false)
const students = ref([])
const selectedStudents = ref([])
const tableRef = ref()
const dialogVisible = ref(false)
const dialogTitle = ref('')
const formRef = ref()
const showPoliticalStatusImport = ref(false)
const showPoliticalStatusEditor = ref(false)
const politicalStatusStudent = ref(null)
const newPoliticalStatus = ref('')
const savingPoliticalStatus = ref(false)

// 检测是否为移动端
const windowWidth = ref(typeof window !== 'undefined' ? window.innerWidth : 1920)
const isMobile = computed(() => windowWidth.value <= 768)

// 年级管理
const gradeList = ref([])
const selectedGrade = ref('')
const gradeStudentCounts = ref({})
const showAddGradeDialog = ref(false)
const newGradeName = ref('')
const addGradeLoading = ref(false)

// 专业管理
const majorOptions = ref([])
const showMajorManageDialog = ref(false)

// 搜索表单
const searchForm = reactive({
  name: '',
  studentId: '',
  major: ''
})

// 分页
const pagination = reactive({
  currentPage: 1,
  pageSize: 10,
  total: 0
})

// 表单
const form = reactive({
  id: '',
  studentId: '',
  name: '',
  gender: '',
  age: 0,
  major: '',
  grade: '',
  className: '',
  phone: '',
  email: '',
  dormitory: '',
  status: '',
  statusRemark: '',
  password: ''
})

// 批量修改状态
const showBatchStatusDialog = ref(false)
const batchStatusLoading = ref(false)
const batchStatusForm = reactive({
  status: '',
  statusRemark: ''
})

// 批量修改专业
const showBatchMajorDialog = ref(false)
const batchMajorLoading = ref(false)
const batchMajorForm = reactive({
  major: ''
})

// 表单验证规则
const rules = {
  studentId: [
    { required: true, message: '请输入学号', trigger: 'blur' }
  ],
  name: [
    { required: true, message: '请输入姓名', trigger: 'blur' }
  ],
  gender: [
    { required: true, message: '请选择性别', trigger: 'change' }
  ],
  major: [
    { required: true, message: '请选择专业', trigger: 'change' }
  ],
  grade: [
    { required: true, message: '请选择年级', trigger: 'change' }
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' }
  ]
}

// 加载专业列表
const loadMajors = async () => {
  try {
    const res = await getMajors()
    if (res.code === 200) {
      majorOptions.value = res.data || []
    } else {
      ElMessage.error(res.msg || '加载专业列表失败')
    }
  } catch (error) {
    ElMessage.error('加载专业列表失败')
  }
}

// 加载年级列表
const loadGradeList = async () => {
  try {
    // 直接使用后端返回的合并后的年级列表（后端已经处理了标准年级覆盖非标准年级的逻辑）
    const res = await getAllGrades()
    if (res.code === 200) {
      gradeList.value = res.data || []
      // 加载每个年级的学生数量
      await loadGradeStudentCounts()
    }
  } catch (error) {
    console.error('加载年级列表失败', error)
  }
}

// 加载每个年级的学生数量
const loadGradeStudentCounts = async () => {
  const counts = {}
  for (const grade of gradeList.value) {
    try {
      const res = await getStudentList({ page: 1, size: 1, grade })
      if (res.code === 200) {
        counts[grade] = res.data.total || 0
      }
    } catch (error) {
      counts[grade] = 0
    }
  }
  gradeStudentCounts.value = counts
}

// 获取年级学生数量
const getGradeStudentCount = (grade) => {
  return gradeStudentCounts.value[grade] || 0
}

// 选择年级
const selectGrade = (grade) => {
  selectedGrade.value = grade
  pagination.currentPage = 1
  loadStudents()
}

// 添加年级
const openAddGradeDialog = () => {
  newGradeName.value = ''
  showAddGradeDialog.value = true
}

const handleAddGrade = async () => {
  const gradeName = (newGradeName.value || '').trim()
  if (!gradeName) {
    ElMessage.warning('请输入年级名称')
    return
  }
  addGradeLoading.value = true
  try {
    const res = await createGrade({ gradeName })
    if (res.code === 200) {
      ElMessage.success('年级添加成功')
      showAddGradeDialog.value = false
      await loadGradeList()
    } else {
      ElMessage.error(res.msg || '添加失败')
    }
  } catch (error) {
    ElMessage.error('添加失败')
  } finally {
    addGradeLoading.value = false
  }
}

// 删除年级
const handleDeleteGrade = async (grade) => {
  try {
    await ElMessageBox.confirm(
      `确认删除年级「${grade}」吗？删除后不影响该年级下的学生数据。`,
      '删除年级',
      { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }
    )
  } catch (error) {
    return
  }
  try {
    const res = await deleteGradeByName(grade)
    if (res.code === 200) {
      ElMessage.success(res.msg || '年级已删除')
      if (selectedGrade.value === grade) {
        selectedGrade.value = ''
        pagination.currentPage = 1
        loadStudents()
      }
      await loadGradeList()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch (error) {
    ElMessage.error('删除失败')
  }
}

// 加载学生列表
const loadStudents = async () => {
  loading.value = true
  try {
    const params = {
      page: pagination.currentPage,
      size: pagination.pageSize,
      name: searchForm.name,
      studentId: searchForm.studentId,
      major: searchForm.major,
      grade: selectedGrade.value || undefined // 空字符串时不传年级参数
    }
    const res = await getStudentList(params)
    if (res.code === 200) {
      students.value = res.data.records || []
      pagination.total = res.data.total || 0
      // 更新当前年级的学生数量
      if (selectedGrade.value && !searchForm.name && !searchForm.studentId && !searchForm.major) {
        gradeStudentCounts.value[selectedGrade.value] = pagination.total
      }
    }
  } catch (error) {
    ElMessage.error('加载学生列表失败')
  } finally {
    loading.value = false
  }
}

// 搜索
const handleSearch = () => {
  pagination.currentPage = 1
  loadStudents()
}

// 重置搜索
const handleReset = () => {
  Object.assign(searchForm, {
    name: '',
    studentId: '',
    major: ''
  })
  handleSearch()
}

// 选择变化
const handleSelectionChange = (selection) => {
  selectedStudents.value = selection
}

// 导入相关
const showImportDialog = ref(false)
const importLoading = ref(false)
const uploadRef = ref()
const importForm = reactive({
  file: null
})

const handleImport = () => {
  if (isPreviewMode()) {
    ElMessage.warning('预览模式不支持导入名单，数据不会保存')
    return
  }
  if (!selectedGrade.value) {
    ElMessage.warning('请先选择年级')
    return
  }
  showImportDialog.value = true
}

const handleFileChange = (file) => {
  importForm.file = file.raw
}

const handleImportSubmit = async () => {
  if (isPreviewMode()) {
    ElMessage.warning('预览模式不支持导入名单，数据不会保存')
    return
  }
  if (!selectedGrade.value) {
    ElMessage.warning('请先选择年级')
    return
  }
  if (!importForm.file) {
    ElMessage.warning('请选择文件')
    return
  }

  const formData = new FormData()
  formData.append('file', importForm.file)
  formData.append('grade', selectedGrade.value)

  importLoading.value = true
  try {
    const res = await importStudents(formData)
    if (res.code === 200) {
      const summary = res.data || {}
      const message = `共 ${summary.total || 0} 行，成功导入 ${summary.imported || 0} 人（无效 ${summary.invalid || 0}、重复 ${summary.duplicate || 0}）`
      const sampleErrors = Array.isArray(summary.sampleErrors) ? summary.sampleErrors : []

      ElMessage.success(message)
      if (sampleErrors.length > 0) {
        ElMessageBox.alert(sampleErrors.join('；'), '以下行未导入', {
          type: 'warning',
          confirmButtonText: '知道了'
        }).catch(() => {})
      }
      showImportDialog.value = false
      importForm.file = null
      uploadRef.value?.clearFiles()
      loadStudents()
      loadGradeStudentCounts()
      await loadMajors()
    } else {
      const sampleErrors = Array.isArray(res.data?.sampleErrors) ? res.data.sampleErrors : []
      if (sampleErrors.length > 0) {
        ElMessageBox.alert(`${res.msg || '导入失败'}：${sampleErrors.join('；')}`, '导入失败', {
          type: 'error',
          confirmButtonText: '知道了'
        }).catch(() => {})
      } else {
        ElMessage.error(res.msg || '导入失败')
      }
    }
  } catch (error) {
    ElMessage.error('导入出错')
  } finally {
    importLoading.value = false
  }
}

// 批量删除
const handleBatchDelete = async () => {
  if (selectedStudents.value.length === 0) {
    ElMessage.warning('请选择要删除的学生')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedStudents.value.length} 个学生吗？此操作不可恢复！`,
      '批量删除确认',
      {
        confirmButtonText: '确定删除',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const ids = selectedStudents.value.map(s => s.id)
    const res = await batchDeleteStudents(ids)
    if (res.code === 200) {
      ElMessage.success(`成功删除 ${ids.length} 个学生`)
      selectedStudents.value = []
      loadStudents()
    } else {
      ElMessage.error(res.msg || '批量删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('批量删除失败')
    }
  }
}

// 批量修改专业
const handleBatchMajorSubmit = async () => {
  if (selectedStudents.value.length === 0) {
    ElMessage.warning('请选择要修改专业的学生')
    return
  }

  if (!batchMajorForm.major) {
    ElMessage.warning('请选择专业')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定要将选中的 ${selectedStudents.value.length} 名学生专业修改为“${batchMajorForm.major}”吗？`,
      '批量修改确认',
      {
        confirmButtonText: '确定修改',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    batchMajorLoading.value = true
    const ids = selectedStudents.value.map(student => student.id)
    const res = await batchUpdateMajor({ ids, major: batchMajorForm.major })
    if (res.code === 200) {
      ElMessage.success(res.msg || '批量修改专业成功')
      showBatchMajorDialog.value = false
      batchMajorForm.major = ''
      selectedStudents.value = []
      tableRef.value?.clearSelection()
      await loadStudents()
      loadGradeStudentCounts()
    } else {
      ElMessage.error(res.msg || '批量修改失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('批量修改失败')
    }
  } finally {
    batchMajorLoading.value = false
  }
}

// 状态变化处理
const handleStatusChange = () => {
  // 如果状态改为"在读"，清空备注
  if (form.status === '在读') {
    form.statusRemark = ''
  }
}

// 批量状态变化处理
const handleBatchStatusChange = () => {
  // 如果状态改为"在读"，清空备注
  if (batchStatusForm.status === '在读') {
    batchStatusForm.statusRemark = ''
  }
}

// 批量修改状态
const handleBatchStatusSubmit = async () => {
  if (!selectedGrade.value) {
    ElMessage.warning('请先选择年级')
    return
  }
  
  if (!batchStatusForm.status) {
    ElMessage.warning('请选择状态')
    return
  }
  
  if (batchStatusForm.status !== '在读' && !batchStatusForm.statusRemark) {
    ElMessage.warning('请输入状态备注')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定要将 ${selectedGrade.value} 的所有学生状态修改为"${batchStatusForm.status}"吗？`,
      '批量修改确认',
      {
        confirmButtonText: '确定修改',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    batchStatusLoading.value = true
    const res = await batchUpdateStatus({
      grade: selectedGrade.value,
      status: batchStatusForm.status,
      statusRemark: batchStatusForm.statusRemark || ''
    })
    
    if (res.code === 200) {
      ElMessage.success('批量修改状态成功')
      showBatchStatusDialog.value = false
      batchStatusForm.status = ''
      batchStatusForm.statusRemark = ''
      loadStudents()
      loadGradeStudentCounts()
    } else {
      ElMessage.error(res.msg || '批量修改失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('批量修改失败')
    }
  } finally {
    batchStatusLoading.value = false
  }
}

// 添加学生
const handleAdd = () => {
  dialogTitle.value = '添加学生'
  Object.assign(form, {
    id: '',
    studentId: '',
    name: '',
    gender: '',
    age: 0,
    major: '',
    grade: '',
    className: '',
    phone: '',
    email: '',
    dormitory: '',
    status: '在读',
    statusRemark: '',
    password: ''
  })
  dialogVisible.value = true
}

// 编辑学生
const handleEdit = (row) => {
  dialogTitle.value = '编辑学生'
  Object.assign(form, row)
  dialogVisible.value = true
}

const editPoliticalStatus = row => {
  politicalStatusStudent.value = {
    studentId: row.studentId,
    name: row.name,
    expectedCurrentStatus: row.politicalStatus ?? null
  }
  newPoliticalStatus.value = row.politicalStatus || ''
  showPoliticalStatusEditor.value = true
}

const savePoliticalStatus = async () => {
  if (savingPoliticalStatus.value || !POLITICAL_STATUS_OPTIONS.includes(newPoliticalStatus.value)) return
  savingPoliticalStatus.value = true
  try {
    const response = await updatePoliticalStatuses([{
      ...politicalStatusStudent.value,
      rowNumber: 1,
      politicalStatus: newPoliticalStatus.value
    }], false)
    const row = response.data?.rows?.[0]
    if (response.code !== 200 || !['updated', 'unchanged'].includes(row?.status)) {
      ElMessage.warning(row?.message || response.msg || '保存政治面貌失败')
      return
    }
    ElMessage.success(row.status === 'unchanged' ? '政治面貌已是所选值' : '政治面貌已更新')
    showPoliticalStatusEditor.value = false
    await loadStudents()
  } catch {
    ElMessage.error('保存政治面貌失败，请稍后重试')
  } finally {
    savingPoliticalStatus.value = false
  }
}

// 恢复学校现有固定格式初始密码，首次登录必须修改。
const handleResetPassword = async (row) => {
  try {
    
    await ElMessageBox.confirm(
      `确定为学生"${row.name}"（学号：${row.studentId}）恢复初始密码（Hbut_加学号后六位）吗？原密码及登录凭证将失效，首次登录必须修改。`,
      '重置密码确认',
      {
        confirmButtonText: '确定重置',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )
    
    const res = await resetStudentPassword(row.studentId, null)
    if (res.code === 200) {
      await ElMessageBox.alert(`初始密码：${res.data}\n首次登录必须修改，请通过可信渠道私下交付本人。`, '初始密码已重置', { confirmButtonText: '确定' })
    } else {
      ElMessage.error(res.msg || '密码重置失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('密码重置失败')
    }
  }
}

// 删除学生
const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm('确定要删除该学生吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    
    const res = await deleteStudent(row.id)
    if (res.code === 200) {
      ElMessage.success('删除成功')
      loadStudents()
    } else {
      ElMessage.error(res.msg || '删除失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

// 移动端操作处理
const handleMobileAction = (command, row) => {
  switch (command) {
    case 'edit':
      handleEdit(row)
      break
    case 'resetPassword':
      handleResetPassword(row)
      break
    case 'delete':
      handleDelete(row)
      break
  }
}

// 提交表单
const handleSubmit = async () => {
  try {
    // 如果状态不是"在读"，验证备注是否填写
    if (form.status && form.status !== '在读' && !form.statusRemark) {
      ElMessage.warning('请输入状态备注')
      return
    }
    
    await formRef.value.validate()
    
    // 确保传递所有必要的字段
    const submitData = {
      ...form,
      // 如果状态是"在读"，清空备注
      statusRemark: form.status === '在读' ? '' : form.statusRemark,
      // 确保id字段存在（编辑时）
      id: form.id || undefined
    }
    
    let res
    if (form.id) {
      res = await updateStudent(submitData)
    } else {
      res = await createStudent(submitData)
    }
    
    if (res.code === 200) {
      ElMessage.success(form.id ? '更新成功' : '添加成功')
      dialogVisible.value = false
      loadStudents()
    } else {
      ElMessage.error(res.msg || '操作失败')
    }
  } catch (error) {
    console.error('提交失败:', error)
    ElMessage.error('表单验证失败')
  }
}

// 对话框关闭
const handleDialogClose = () => {
  formRef.value?.resetFields()
}

// 分页大小变化
const handleSizeChange = (size) => {
  pagination.pageSize = size
  loadStudents()
}

// 当前页变化
const handleCurrentChange = (page) => {
  pagination.currentPage = page
  loadStudents()
}

onMounted(async () => {
  await loadGradeList()
  await loadMajors()
  loadStudents()
  // 初始化窗口宽度并监听变化
  if (typeof window !== 'undefined') {
    windowWidth.value = window.innerWidth
    const handleResize = () => {
      windowWidth.value = window.innerWidth
    }
    window.addEventListener('resize', handleResize)
    // 清理函数
    onUnmounted(() => {
      window.removeEventListener('resize', handleResize)
    })
  }
})
</script>

<style scoped>
.students-list {
  padding: 20px;
  height: calc(100vh - 60px);
  overflow: hidden;
}

.students-layout {
  display: flex;
  height: 100%;
  gap: 20px;
}

/* 左侧年级边栏 */
.grade-sidebar {
  width: 200px;
  min-width: 200px;
  background: #fff;
  border-radius: 4px;
  padding: 16px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
  overflow-y: auto;
  height: 100%;
}

.grade-header {
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e4e7ed;
}

.grade-header h3 {
  margin: 0 0 12px 0;
  font-size: 16px;
  font-weight: 500;
  color: #303133;
}

.grade-header .el-button {
  width: 100%;
}

.grade-list {
  max-height: calc(100vh - 200px);
  overflow-y: auto;
}

.grade-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  margin-bottom: 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
  border: 1px solid transparent;
  background-color: #f5f7fa;
}

.grade-item:hover {
  background-color: #ecf5ff;
  border-color: #c0c4cc;
}

.grade-item.active {
  background-color: #409eff;
  color: #fff;
  font-weight: 500;
  border-color: #409eff;
}

.grade-item.active .grade-badge {
  background-color: rgba(255, 255, 255, 0.3);
}

.grade-badge {
  margin-left: 10px;
}

/* 主内容区 */
.main-content {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.main-content .el-card {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.main-content .el-card__body {
  flex: 1;
  overflow: auto;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-btns {
  display: flex;
  gap: 10px;
}

.major-field {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.import-upload {
  display: inline-block;
}

.search-bar {
  margin-bottom: 20px;
}

.table-wrapper {
  width: 100%;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.table-wrapper :deep(.el-table) {
  table-layout: fixed;
}

.table-wrapper :deep(.el-table__body-wrapper) {
  overflow-x: auto;
}

/* 移动端表格样式 */
.table-wrapper.mobile-table {
  min-width: 500px;
}

.table-wrapper.mobile-table :deep(.el-table) {
  min-width: 500px;
  table-layout: fixed;
}

.table-wrapper.mobile-table :deep(.el-table th),
.table-wrapper.mobile-table :deep(.el-table td) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mobile-button-group {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
}

.mobile-button-group .search-btn,
.mobile-button-group .reset-btn {
  width: 100%;
}

.mobile-button-group .search-btn {
  margin-bottom: 10px;
}

.hidden-mobile {
  display: none !important;
}

.pagination {
  margin-top: 20px;
  text-align: right;
}

.dialog-footer {
  text-align: right;
}

/* 年级侧边栏样式 */
.grade-sidebar {
  padding: 10px;
}

.grade-header {
  margin-bottom: 20px;
}

.grade-list {
  max-height: calc(100vh - 200px);
  overflow-y: auto;
}

.grade-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  margin-bottom: 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
  border: 1px solid #e4e7ed;
}

.grade-item:hover {
  background-color: #f5f7fa;
  border-color: #c0c4cc;
}

.grade-item.active {
  background-color: #ecf5ff;
  border-color: #409eff;
  color: #409eff;
  font-weight: 500;
}

.grade-badge {
  margin-left: 10px;
}

.grade-item-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.grade-remove {
  display: none;
  color: #f56c6c;
  cursor: pointer;
}

.grade-item:hover .grade-remove {
  display: inline-flex;
}

.grade-item.active:hover .grade-remove {
  color: #ffffff;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .students-list {
    padding: 10px;
    height: auto;
  }

  .students-layout {
    flex-direction: column;
  }

  .grade-sidebar {
    width: 100%;
    min-width: auto;
    height: auto;
    max-height: 300px;
    margin-bottom: 10px;
  }

  .main-content {
    width: 100%;
  }

  .card-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .header-btns {
    width: 100%;
    display: flex;
    gap: 10px;
  }

  .header-btns .el-button {
    flex: 1;
  }

  .search-bar {
    margin-bottom: 15px;
  }

  .search-bar .el-col {
    margin-bottom: 10px;
  }

  .table-wrapper {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }

  .table-wrapper.mobile-table {
    min-width: 500px;
  }

  .table-wrapper :deep(.el-table) {
    font-size: 12px;
    table-layout: fixed;
    min-width: 500px;
  }

  .table-wrapper :deep(.el-table .hidden-mobile) {
    display: none !important;
  }

  .table-wrapper :deep(.el-table__body-wrapper) {
    overflow-x: auto;
  }

  /* 强制移动端列宽 */
  .table-wrapper :deep(.el-table .col-student-id) {
    width: 130px !important;
    min-width: 130px !important;
    max-width: 130px !important;
  }

  .table-wrapper :deep(.el-table .col-name) {
    width: 80px !important;
    min-width: 80px !important;
    max-width: 80px !important;
  }

  .table-wrapper :deep(.el-table .col-grade) {
    width: 70px !important;
    min-width: 70px !important;
    max-width: 70px !important;
  }

  .table-wrapper :deep(.el-table .col-gender) {
    width: 50px !important;
    min-width: 50px !important;
    max-width: 50px !important;
  }

  .table-wrapper :deep(.el-table .col-status) {
    width: 60px !important;
    min-width: 60px !important;
    max-width: 60px !important;
  }

  :deep(.el-dialog) {
    width: 95vw !important;
  }

  :deep(.el-form-item__label) {
    font-size: 13px;
  }

  :deep(.el-pagination) {
    flex-wrap: wrap;
    justify-content: center;
  }
}

@media (max-width: 480px) {
  .students-list {
    padding: 8px;
  }

  :deep(.el-table) {
    font-size: 11px;
  }

  :deep(.el-dialog) {
    width: 98vw !important;
  }
}
</style> 
