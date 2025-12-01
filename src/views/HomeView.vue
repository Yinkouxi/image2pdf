<script setup lang="ts">
import { ref, computed } from 'vue'
import { ElMessage, ElNotification } from 'element-plus'
import { Upload, Download, Delete, Picture, FolderOpened } from '@element-plus/icons-vue'
import {
  processFiles,
  buildFolderTree,
  sortImagesByName,
  cleanupImageUrls,
  type ImageFile,
  type FolderStructure
} from '../utils/fileProcessor'
import {
  generatePDFs,
  downloadPDFs,
  PDFGenerationMode,
  type PDFResult
} from '../utils/pdfGenerator'

// 状态管理
const images = ref<ImageFile[]>([])
const folderTree = ref<FolderStructure | null>(null)
const selectedMode = ref<PDFGenerationMode>(PDFGenerationMode.ALL_IN_ONE)
const maxDepth = ref(5)
const isProcessing = ref(false)
const isGenerating = ref(false)
const uploadProgress = ref(0)

// 计算属性
const imageCount = computed(() => images.value.length)
const totalSize = computed(() => {
  const bytes = images.value.reduce((sum, img) => sum + img.size, 0)
  return formatFileSize(bytes)
})

// 格式化文件大小
function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 处理文件上传
async function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement
  if (!target.files || target.files.length === 0) return

  const files = Array.from(target.files)
  await processUploadedFiles(files)

  // 清空input，允许重复上传同一文件
  target.value = ''
}

// 处理拖拽上传
async function handleDrop(event: DragEvent) {
  event.preventDefault()
  event.stopPropagation()

  const files = Array.from(event.dataTransfer?.files || [])
  if (files.length === 0) return

  await processUploadedFiles(files)
}

// 处理上传的文件
async function processUploadedFiles(files: File[]) {
  if (isProcessing.value) return

  isProcessing.value = true
  uploadProgress.value = 0

  try {
    ElMessage.info('正在处理文件...')

    const newImages = await processFiles(files, maxDepth.value)

    if (newImages.length === 0) {
      ElMessage.warning('未找到任何图片文件')
      return
    }

    // 合并新图片到现有列表
    images.value = [...images.value, ...newImages]

    // 按文件名排序
    images.value = sortImagesByName(images.value)

    // 构建文件夹树
    folderTree.value = buildFolderTree(images.value)

    uploadProgress.value = 100

    ElMessage.success(`成功添加 ${newImages.length} 张图片`)
  } catch (error: any) {
    ElMessage.error('处理文件失败: ' + error.message)
    console.error(error)
  } finally {
    isProcessing.value = false
  }
}

// 删除图片
function removeImage(index: number) {
  const image = images.value[index]
  if (!image) return
  URL.revokeObjectURL(image.url)
  images.value.splice(index, 1)

  // 重新构建文件夹树
  if (images.value.length > 0) {
    folderTree.value = buildFolderTree(images.value)
  } else {
    folderTree.value = null
  }
}

// 清空所有图片
function clearAll() {
  cleanupImageUrls(images.value)
  images.value = []
  folderTree.value = null
  ElMessage.success('已清空所有图片')
}

// 生成PDF
async function generatePDF() {
  if (images.value.length === 0) {
    ElMessage.warning('请先上传图片')
    return
  }

  if (isGenerating.value) return

  isGenerating.value = true

  try {
    ElNotification({
      title: '开始生成PDF',
      message: '正在处理中，请稍候...',
      type: 'info'
    })

    const pdfs = await generatePDFs(
      images.value,
      folderTree.value!,
      selectedMode.value,
      (current, total) => {
        console.log(`生成进度: ${current}/${total}`)
      }
    )

    // 下载生成的PDF
    downloadPDFs(pdfs)

    ElNotification({
      title: '生成成功',
      message: `已生成 ${pdfs.length} 个PDF文件`,
      type: 'success'
    })
  } catch (error: any) {
    ElMessage.error('生成PDF失败: ' + error.message)
    console.error(error)
  } finally {
    isGenerating.value = false
  }
}

// 拖拽相关
function handleDragOver(event: DragEvent) {
  event.preventDefault()
  event.stopPropagation()
}
</script>

<template>
  <div class="container">
    <div class="header">
      <h1>图片转PDF工具</h1>
      <p class="subtitle">支持批量上传图片或zip压缩包，自动提取并转换为PDF</p>
    </div>

    <!-- 上传区域 -->
    <div class="upload-section">
      <div
        class="upload-area"
        @drop="handleDrop"
        @dragover="handleDragOver"
        @dragleave.prevent
      >
        <el-icon :size="60" color="#409eff">
          <Upload />
        </el-icon>
        <p class="upload-text">拖拽文件到这里，或点击上传</p>
        <p class="upload-hint">支持 jpg、png、gif、webp 图片和 zip 压缩包</p>
        <input
          type="file"
          multiple
          accept="image/*,.zip"
          @change="handleFileChange"
          class="file-input"
        />
      </div>

      <!-- 配置选项 -->
      <div class="options">
        <el-card>
          <template #header>
            <span>生成选项</span>
          </template>

          <div class="option-item">
            <label>PDF生成模式:</label>
            <el-radio-group v-model="selectedMode">
              <el-radio :label="PDFGenerationMode.ALL_IN_ONE">合并为一个PDF</el-radio>
              <el-radio :label="PDFGenerationMode.BY_FOLDER">按文件夹分组</el-radio>
            </el-radio-group>
          </div>

          <div class="option-item">
            <label>最大嵌套深度:</label>
            <el-input-number v-model="maxDepth" :min="1" :max="10" />
            <span class="hint">限制压缩包嵌套层数（防止恶意文件）</span>
          </div>

          <div class="option-item stats">
            <el-statistic title="图片数量" :value="imageCount" />
            <el-statistic title="总大小" :value="totalSize" />
          </div>
        </el-card>
      </div>
    </div>

    <!-- 图片预览区域 -->
    <div v-if="images.length > 0" class="preview-section">
      <div class="section-header">
        <h2>
          <el-icon><Picture /></el-icon>
          图片预览 ({{ imageCount }})
        </h2>
        <div class="actions">
          <el-button type="primary" :loading="isGenerating" @click="generatePDF">
            <el-icon><Download /></el-icon>
            生成PDF
          </el-button>
          <el-button type="danger" @click="clearAll">
            <el-icon><Delete /></el-icon>
            清空
          </el-button>
        </div>
      </div>

      <div class="image-grid">
        <div v-for="(image, index) in images" :key="index" class="image-item">
          <div class="image-wrapper">
            <img :src="image.url" :alt="image.name" />
            <div class="image-overlay">
              <el-button
                type="danger"
                circle
                size="small"
                @click="removeImage(index)"
              >
                <el-icon><Delete /></el-icon>
              </el-button>
            </div>
          </div>
          <div class="image-info">
            <div class="image-name" :title="image.name">{{ image.name }}</div>
            <div class="image-meta">
              <el-icon><FolderOpened /></el-icon>
              {{ image.folder }}
            </div>
          </div>
        </div>
      </div>

      <!-- 底部操作按钮 -->
      <div class="bottom-actions">
        <el-button type="primary" size="large" :loading="isGenerating" @click="generatePDF">
          <el-icon><Download /></el-icon>
          生成PDF
        </el-button>
        <el-button type="danger" size="large" @click="clearAll">
          <el-icon><Delete /></el-icon>
          清空所有图片
        </el-button>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty-state">
      <el-icon :size="100" color="#dcdfe6">
        <Picture />
      </el-icon>
      <p>暂无图片，请上传文件</p>
    </div>
  </div>
</template>

<style scoped>
.container {
  max-width: 1400px;
  margin: 0 auto;
  padding: 20px;
}

.header {
  text-align: center;
  margin-bottom: 40px;
}

.header h1 {
  font-size: 32px;
  color: #303133;
  margin-bottom: 10px;
}

.subtitle {
  color: #909399;
  font-size: 14px;
}

.upload-section {
  display: grid;
  grid-template-columns: 1fr 400px;
  gap: 20px;
  margin-bottom: 40px;
}

@media (max-width: 1024px) {
  .upload-section {
    grid-template-columns: 1fr;
  }
}

.upload-area {
  position: relative;
  border: 2px dashed #dcdfe6;
  border-radius: 8px;
  padding: 60px 20px;
  text-align: center;
  background: #fafafa;
  cursor: pointer;
  transition: all 0.3s;
}

.upload-area:hover {
  border-color: #409eff;
  background: #f0f9ff;
}

.file-input {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: pointer;
}

.upload-text {
  font-size: 16px;
  color: #606266;
  margin: 20px 0 10px;
}

.upload-hint {
  font-size: 12px;
  color: #909399;
}

.options {
  height: fit-content;
}

.option-item {
  margin-bottom: 20px;
}

.option-item:last-child {
  margin-bottom: 0;
}

.option-item label {
  display: block;
  margin-bottom: 10px;
  color: #606266;
  font-size: 14px;
}

.option-item .hint {
  display: block;
  margin-top: 5px;
  font-size: 12px;
  color: #909399;
}

.option-item.stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-top: 30px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}

.preview-section {
  margin-top: 40px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 2px solid #ebeef5;
}

.section-header h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 20px;
  color: #303133;
  margin: 0;
}

.actions {
  display: flex;
  gap: 10px;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 20px;
}

.image-item {
  border: 1px solid #ebeef5;
  border-radius: 8px;
  overflow: hidden;
  transition: all 0.3s;
  background: white;
}

.image-item:hover {
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.image-wrapper {
  position: relative;
  width: 100%;
  height: 200px;
  overflow: hidden;
  background: #f5f7fa;
}

.image-wrapper img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.image-overlay {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
}

.image-item:hover .image-overlay {
  opacity: 1;
}

.image-info {
  padding: 12px;
}

.image-name {
  font-size: 14px;
  color: #303133;
  margin-bottom: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.image-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: #909399;
}

.bottom-actions {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 40px;
  padding-top: 30px;
  border-top: 2px solid #ebeef5;
}

.empty-state {
  text-align: center;
  padding: 100px 20px;
  color: #909399;
}

.empty-state p {
  margin-top: 20px;
  font-size: 16px;
}
</style>
