# 图片转PDF工具

一个纯前端的图片转PDF Web应用，支持批量上传图片或压缩包，自动提取并转换为PDF。

## 功能特性

- 📁 **批量上传** - 支持同时上传多张图片
- 📦 **压缩包支持** - 自动解压zip文件并提取图片
- 🔄 **嵌套解压** - 支持最多5层嵌套的压缩包
- 🖼️ **图片预览** - 实时预览上传的图片
- 📄 **多种生成模式**
  - 合并所有图片为一个PDF
  - 按文件夹分组生成多个PDF
- 🎨 **拖拽上传** - 支持拖拽文件到页面上传
- 🔒 **隐私安全** - 所有处理在本地浏览器完成，不上传服务器

## 支持的格式

**图片格式**: JPG, JPEG, PNG, GIF, BMP, WEBP
**压缩包**: ZIP (不支持 RAR, 7Z)

## 技术栈

- **Vue 3** - 渐进式JavaScript框架
- **TypeScript** - 类型安全
- **Element Plus** - UI组件库
- **JSZip** - ZIP文件解压
- **pdf-lib** - PDF生成
- **Vite** - 构建工具

## 本地开发

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

### 构建生产版本

```bash
npm run build
```

### 预览生产构建

```bash
npm run preview
```

## 部署到 Vercel

### 方式一：通过 Vercel CLI

```bash
# 安装 Vercel CLI
npm install -g vercel

# 登录
vercel login

# 部署
vercel
```

### 方式二：通过 Vercel 网站

1. 将代码推送到 GitHub
2. 在 [Vercel](https://vercel.com) 导入项目
3. 自动检测为 Vue 项目并部署

## 使用说明

1. **上传文件**
   - 点击上传区域选择文件
   - 或直接拖拽文件到上传区域
   - 支持同时上传多个文件

2. **选择生成模式**
   - **合并为一个PDF**: 所有图片合并成一个文件
   - **按文件夹分组**: 根据原始文件夹结构生成多个PDF

3. **调整设置**
   - 可以设置最大嵌套深度（1-10层）
   - 默认为5层

4. **生成PDF**
   - 点击"生成PDF"按钮
   - 等待处理完成
   - 自动下载生成的PDF文件

## 注意事项

- 大量图片可能占用较多内存，建议分批处理
- 压缩包只支持 ZIP 格式
- 所有处理在本地完成，不会上传到服务器
- 建议使用现代浏览器（Chrome, Firefox, Edge, Safari）

## 开源协议

MIT License
