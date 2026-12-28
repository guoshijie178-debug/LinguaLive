# LinguaLive

**AI-powered Real-time Bilingual Subtitles**

LinguaLive 是一个基于人工智能的实时双语字幕项目，旨在帮助用户理解英文视频内容。

项目通过浏览器扩展采集视频标签页的音频，利用 AI 语音识别和机器翻译技术，将英文语音实时转换为中英文双语字幕。

## 项目演示

<-- 项目截图可以在后续补充 -->

## 项目功能

- **音频采集**：通过浏览器扩展采集视频标签页音频。
- **语音识别**：使用 Faster-Whisper 识别英文语音。
- **机器翻译**：使用 Argos Translate 将英文翻译为中文。
- **双语字幕**：同时显示英文原文和中文字幕。
- **实时通信**：通过 WebSocket 实现后端与浏览器之间的字幕通信。
- **音频分块处理**：将音频分块发送和处理，降低实时字幕延迟。
- **字幕去重**：对识别结果进行处理，减少重复字幕。

## 技术栈

| 技术 | 用途 |
|---|---|
| Python | 后端开发 |
| FastAPI | 后端 API 框架 |
| Uvicorn | ASGI 服务器 |
| Faster-Whisper | 英文语音识别 |
| Argos Translate | 英译中机器翻译 |
| JavaScript | 浏览器扩展与前端开发 |
| WebSocket | 实时字幕通信 |
| CUDA | NVIDIA GPU 加速 |

## 项目结构

```text
LinguaLive/
│
├── extension/
│   ├── background.js
│   ├── content.js
│   ├── manifest.json
│   ├── offscreen.html
│   ├── offscreen.js
│   └── style.css
│
├── ai_engine.py
├── server.py
├── app.js
├── index.html
├── style.css
├── download_argos.py
├── requirements.txt
├── .gitignore
└── README.md
```

## 环境要求

- Windows 10 / Windows 11
- Python 3.13（当前开发环境使用的版本）
- Google Chrome 或兼容 Chromium 的浏览器
- NVIDIA GPU（当前 AI 引擎配置使用 CUDA）
- 与 Faster-Whisper、CTranslate2 兼容的 CUDA 和 cuDNN 运行环境

**注意：**

1. 当前项目的 AI 引擎使用 `device="cuda"` 和 `compute_type="float16"`，因此目前主要面向具有兼容 NVIDIA GPU 的环境。
2. 项目没有直接提供 CUDA 和 cuDNN DLL，需要根据实际运行环境自行配置。
3. 项目使用的 Whisper small 模型需要在首次运行时下载，具体下载时间取决于网络环境。

## 安装与运行

### 1. 克隆项目

```bash
git clone https://github.com/guoshijie178-debug/LinguaLive.git

cd LinguaLive
```

### 2. 创建 Python 虚拟环境

```bash
python -m venv .venv
```

激活虚拟环境：

```powershell
.venv\Scripts\activate
```

### 3. 安装 Python 依赖

```bash
pip install -r requirements.txt
```

当前项目使用的主要依赖：

| 依赖 | 版本 |
|---|---|
| fastapi | 0.168.5 |
| uvicorn | 0.58.0 |
| python-multipart | 0.0.37 |
| faster-whisper | 1.2.1 |
| argostranslate | 1.11.0 |

### 4. 配置 CUDA 和 cuDNN

当前 AI 引擎使用 NVIDIA GPU 进行语音识别。

请根据 Faster-Whisper 和 CTranslate2 的要求配置兼容的 CUDA、cuDNN 运行环境。

项目使用的本地 DLL 加载目录为：

```text
libs/
```

该目录中的第三方运行库没有包含在 Git 仓库中，需要根据自己的环境配置。

### 5. 安装 Argos Translate 语言包

运行项目提供的脚本：

```bash
python download_argos.py
```

按照脚本执行结果完成英译中语言包安装。

### 6. 启动后端

在项目根目录执行：

```bash
python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

如果看到：

```text
Uvicorn running on http://127.0.0.1:8000
```

说明后端启动成功。

可以通过以下地址检查服务：

- API 首页：http://127.0.0.1:8000/
- 服务状态：http://127.0.0.1:8000/status
- API 文档：http://127.0.0.1:8000/docs

### 7. 安装浏览器扩展

1. 打开 Google Chrome。
2. 访问 `chrome://extensions/`。
3. 开启右上角的「开发者模式」。
4. 点击「加载已解压的扩展程序」。
5. 选择项目中的 `extension` 文件夹。

### 8. 使用 LinguaLive

1. 确保后端服务正常运行。
2. 打开包含英文视频的网页。
3. 使用 LinguaLive 浏览器扩展启动音频采集。
4. 等待语音识别和翻译处理。
5. 查看视频页面中的英文原文和中文字幕。

## API 接口

| 请求方式 | 接口 | 功能 |
|---|---|---|
| GET | `/` | 查看后端运行信息 |
| GET | `/status` | 检查服务状态