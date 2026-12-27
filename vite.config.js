import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const quizDir = path.resolve(rootDir, 'Quiz')
const quizHtmlPath = path.join(quizDir, 'christmas-quiz.html')
const quizAssetsDir = path.join(quizDir, 'assets')

const readQuizHtml = () =>
  fs.readFileSync(quizHtmlPath, 'utf8').replaceAll('"assets/', '"/quiz/assets/')

const serveQuizAssets = (baseDir, pathname, res) => {
  const rel = decodeURIComponent(pathname.slice('/quiz/assets/'.length))
  const filePath = path.resolve(baseDir, rel)
  if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return false
  }
  const ext = path.extname(filePath).toLowerCase()
  const mimeMap = {
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
  }
  res.setHeader('Content-Type', mimeMap[ext] || 'application/octet-stream')
  fs.createReadStream(filePath).pipe(res)
  return true
}

function quizStaticPlugin() {
  let outDir = path.resolve(rootDir, 'dist')

  return {
    name: 'quiz-static-plugin',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '').split('?')[0]
        if (pathname === '/quiz' || pathname === '/quiz/' || pathname === '/quiz/index.html') {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(readQuizHtml())
          return
        }
        if (pathname.startsWith('/quiz/assets/') && serveQuizAssets(quizAssetsDir, pathname, res)) {
          return
        }
        next()
      })
    },
    configurePreviewServer(server) {
      const distQuizDir = path.join(outDir, 'quiz')
      const distQuizHtml = path.join(distQuizDir, 'index.html')
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '').split('?')[0]
        if ((pathname === '/quiz' || pathname === '/quiz/' || pathname === '/quiz/index.html') && fs.existsSync(distQuizHtml)) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(fs.readFileSync(distQuizHtml, 'utf8'))
          return
        }
        if (pathname.startsWith('/quiz/assets/') && serveQuizAssets(path.join(distQuizDir, 'assets'), pathname, res)) {
          return
        }
        next()
      })
    },
    closeBundle() {
      if (!fs.existsSync(quizHtmlPath)) return
      const distQuizDir = path.join(outDir, 'quiz')
      const distAssetsDir = path.join(distQuizDir, 'assets')
      fs.mkdirSync(distAssetsDir, { recursive: true })
      fs.writeFileSync(path.join(distQuizDir, 'index.html'), readQuizHtml(), 'utf8')
      if (fs.existsSync(quizAssetsDir)) {
        fs.cpSync(quizAssetsDir, distAssetsDir, { recursive: true })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), quizStaticPlugin()],
  server: {
    allowedHosts: true,
  },
})
