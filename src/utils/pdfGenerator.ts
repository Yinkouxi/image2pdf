import { PDFDocument } from 'pdf-lib'
import type { ImageFile, FolderStructure } from './fileProcessor'

/**
 * PDF生成模式
 */
export enum PDFGenerationMode {
  ALL_IN_ONE = 'all_in_one', // 所有图片合并成一个PDF
  BY_FOLDER = 'by_folder' // 按文件夹分组生成多个PDF
}

/**
 * PDF生成结果
 */
export interface PDFResult {
  name: string
  blob: Blob
  size: number
}

/**
 * 将图片转换为PDF页面
 */
async function embedImageInPDF(pdfDoc: PDFDocument, imageBlob: Blob): Promise<void> {
  const arrayBuffer = await imageBlob.arrayBuffer()
  const uint8Array = new Uint8Array(arrayBuffer)

  let image
  const type = imageBlob.type

  try {
    if (type === 'image/jpeg' || type === 'image/jpg') {
      image = await pdfDoc.embedJpg(uint8Array)
    } else if (type === 'image/png') {
      image = await pdfDoc.embedPng(uint8Array)
    } else {
      // 对于其他格式，尝试通过canvas转换为PNG
      const imageBitmap = await createImageBitmap(imageBlob)
      const canvas = document.createElement('canvas')
      canvas.width = imageBitmap.width
      canvas.height = imageBitmap.height

      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('无法创建canvas context')

      ctx.drawImage(imageBitmap, 0, 0)

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(blob => {
          if (blob) resolve(blob)
          else reject(new Error('Canvas转换失败'))
        }, 'image/png')
      })

      const pngBuffer = await pngBlob.arrayBuffer()
      image = await pdfDoc.embedPng(new Uint8Array(pngBuffer))
    }

    const page = pdfDoc.addPage()
    const { width, height } = image.scale(1)

    // 计算缩放比例以适应页面
    const pageWidth = page.getWidth()
    const pageHeight = page.getHeight()

    const scale = Math.min(pageWidth / width, pageHeight / height)

    const scaledWidth = width * scale
    const scaledHeight = height * scale

    const x = (pageWidth - scaledWidth) / 2
    const y = (pageHeight - scaledHeight) / 2

    page.drawImage(image, {
      x,
      y,
      width: scaledWidth,
      height: scaledHeight
    })
  } catch (error) {
    console.error('嵌入图片失败:', error)
    throw error
  }
}

/**
 * 从图片列表生成单个PDF
 */
async function generateSinglePDF(images: ImageFile[], name: string): Promise<PDFResult> {
  const pdfDoc = await PDFDocument.create()

  for (const image of images) {
    await embedImageInPDF(pdfDoc, image.blob)
  }

  const pdfBytes = await pdfDoc.save()
  const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' })

  return {
    name: `${name}.pdf`,
    blob,
    size: blob.size
  }
}

/**
 * 按文件夹递归生成PDF
 */
async function generatePDFsByFolder(
  folder: FolderStructure,
  results: PDFResult[] = []
): Promise<PDFResult[]> {
  // 如果当前文件夹有图片，生成PDF
  if (folder.images.length > 0) {
    const pdfName = folder.path || '所有图片'
    const pdf = await generateSinglePDF(folder.images, pdfName)
    results.push(pdf)
  }

  // 递归处理子文件夹
  for (const child of folder.children) {
    await generatePDFsByFolder(child, results)
  }

  return results
}

/**
 * 生成PDF
 * @param images 图片列表
 * @param folderTree 文件夹树结构
 * @param mode 生成模式
 * @param onProgress 进度回调
 */
export async function generatePDFs(
  images: ImageFile[],
  folderTree: FolderStructure,
  mode: PDFGenerationMode,
  onProgress?: (current: number, total: number) => void
): Promise<PDFResult[]> {
  if (images.length === 0) {
    throw new Error('没有可用的图片')
  }

  let results: PDFResult[] = []

  if (mode === PDFGenerationMode.ALL_IN_ONE) {
    // 所有图片合并成一个PDF
    onProgress?.(0, 1)
    const pdf = await generateSinglePDF(images, '所有图片')
    results = [pdf]
    onProgress?.(1, 1)
  } else {
    // 按文件夹分组生成多个PDF
    results = await generatePDFsByFolder(folderTree)

    // 如果没有生成任何PDF（所有图片都在根目录且没有子文件夹）
    if (results.length === 0 && images.length > 0) {
      const pdf = await generateSinglePDF(images, '所有图片')
      results = [pdf]
    }

    onProgress?.(results.length, results.length)
  }

  return results
}

/**
 * 下载PDF文件
 */
export function downloadPDF(pdf: PDFResult): void {
  const url = URL.createObjectURL(pdf.blob)
  const a = document.createElement('a')
  a.href = url
  a.download = pdf.name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * 批量下载PDF文件
 */
export function downloadPDFs(pdfs: PDFResult[]): void {
  pdfs.forEach((pdf, index) => {
    setTimeout(() => {
      downloadPDF(pdf)
    }, index * 100) // 延迟下载，避免浏览器阻止
  })
}
