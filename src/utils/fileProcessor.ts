import JSZip from 'jszip'

// 支持的图片格式
const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp']

// 图片文件接口
export interface ImageFile {
  name: string
  path: string
  blob: Blob
  url: string
  size: number
  folder: string
}

// 文件夹结构接口
export interface FolderStructure {
  name: string
  path: string
  images: ImageFile[]
  children: FolderStructure[]
}

/**
 * 检查文件是否为图片
 */
function isImageFile(filename: string): boolean {
  const ext = filename.split('.').pop()?.toLowerCase()
  return ext ? IMAGE_EXTENSIONS.includes(ext) : false
}

/**
 * 检查文件是否为zip
 */
function isZipFile(filename: string): boolean {
  return filename.toLowerCase().endsWith('.zip')
}

/**
 * 递归解压zip文件（支持嵌套）
 * @param file 文件或Blob
 * @param currentPath 当前路径
 * @param currentDepth 当前深度
 * @param maxDepth 最大深度
 */
async function extractZipRecursive(
  file: File | Blob,
  currentPath: string = '',
  currentDepth: number = 0,
  maxDepth: number = 5
): Promise<ImageFile[]> {
  if (currentDepth >= maxDepth) {
    console.warn(`达到最大嵌套深度 ${maxDepth}，停止解压`)
    return []
  }

  const images: ImageFile[] = []

  try {
    const zip = await JSZip.loadAsync(file)

    // 遍历zip中的所有文件
    for (const [relativePath, zipEntry] of Object.entries(zip.files)) {
      // 跳过目录和隐藏文件
      if (zipEntry.dir || relativePath.startsWith('__MACOSX') || relativePath.includes('.DS_Store')) {
        continue
      }

      const fullPath = currentPath ? `${currentPath}/${relativePath}` : relativePath
      const fileName = relativePath.split('/').pop() || relativePath

      // 如果是图片文件
      if (isImageFile(fileName)) {
        const blob = await zipEntry.async('blob')
        const url = URL.createObjectURL(blob)

        images.push({
          name: fileName,
          path: fullPath,
          blob,
          url,
          size: blob.size,
          folder: currentPath || '根目录'
        })
      }
      // 如果是嵌套的zip文件
      else if (isZipFile(fileName)) {
        const blob = await zipEntry.async('blob')
        const nestedImages = await extractZipRecursive(
          blob,
          fullPath.replace('.zip', ''),
          currentDepth + 1,
          maxDepth
        )
        images.push(...nestedImages)
      }
    }
  } catch (error) {
    console.error('解压zip文件失败:', error)
    throw new Error(`解压失败: ${error}`)
  }

  return images
}

/**
 * 处理上传的文件列表
 * @param files 文件列表
 * @param maxDepth 最大嵌套深度
 */
export async function processFiles(files: File[], maxDepth: number = 5): Promise<ImageFile[]> {
  const allImages: ImageFile[] = []

  for (const file of files) {
    // 如果是图片文件，直接添加
    if (isImageFile(file.name)) {
      const url = URL.createObjectURL(file)
      allImages.push({
        name: file.name,
        path: file.name,
        blob: file,
        url,
        size: file.size,
        folder: '根目录'
      })
    }
    // 如果是zip文件，解压提取
    else if (isZipFile(file.name)) {
      const images = await extractZipRecursive(file, file.name.replace('.zip', ''), 0, maxDepth)
      allImages.push(...images)
    }
  }

  return allImages
}

/**
 * 构建文件夹树结构
 */
export function buildFolderTree(images: ImageFile[]): FolderStructure {
  const root: FolderStructure = {
    name: '根目录',
    path: '',
    images: [],
    children: []
  }

  const folderMap = new Map<string, FolderStructure>()
  folderMap.set('', root)

  for (const image of images) {
    const pathParts = image.path.split('/')
    const fileName = pathParts.pop() || ''

    let currentPath = ''
    let parent = root

    // 构建文件夹层级
    for (let i = 0; i < pathParts.length; i++) {
      const folderName = pathParts[i]
      if (!folderName) continue

      currentPath = currentPath ? `${currentPath}/${folderName}` : folderName

      if (!folderMap.has(currentPath)) {
        const newFolder: FolderStructure = {
          name: folderName,
          path: currentPath,
          images: [],
          children: []
        }
        folderMap.set(currentPath, newFolder)
        parent.children.push(newFolder)
      }

      parent = folderMap.get(currentPath)!
    }

    // 将图片添加到对应文件夹
    parent.images.push(image)
  }

  return root
}

/**
 * 按文件名自然排序
 */
export function sortImagesByName(images: ImageFile[]): ImageFile[] {
  return [...images].sort((a, b) => {
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
  })
}

/**
 * 清理图片URL
 */
export function cleanupImageUrls(images: ImageFile[]): void {
  images.forEach(image => {
    if (image.url) {
      URL.revokeObjectURL(image.url)
    }
  })
}
