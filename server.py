
from fastapi import (
    FastAPI,
    UploadFile,
    File,
    HTTPException,
    WebSocket,
    WebSocketDisconnect
)
from fastapi.middleware.cors import CORSMiddleware
import tempfile
import os

from ai_engine import recognize_audio, translate_text


app = FastAPI(title="LinguaLive API")


# 保存当前连接的字幕客户端
active_connections = set()


# 字幕广播函数
async def broadcast_subtitle(english, chinese):
    message = {
        "english": english,
        "chinese": chinese
    }

    for connection in list(active_connections):
        try:
            await connection.send_json(message)

        except Exception as e:
            print("字幕发送失败：", e)
            active_connections.discard(connection)


# 跨域配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# 首页
@app.get("/")
def home():
    return {
        "project": "LinguaLive",
        "message": "后端启动成功！"
    }


# 状态检查
@app.get("/status")
def status():
    return {
        "status": "running",
        "speech_recognition": "ready",
        "translation": "ready"
    }


# 音频识别和翻译
@app.post("/translate")
async def translate_audio(file: UploadFile = File(...)):
    suffix = os.path.splitext(file.filename or "")[1] or ".wav"

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp_file:
            temp_file.write(await file.read())
            temp_path = temp_file.name

        # 英文语音识别
        english_text = recognize_audio(temp_path)

        # 中文翻译
        chinese_text = translate_text(english_text)

        # 广播双语字幕
        await broadcast_subtitle(
            english_text,
            chinese_text
        )

        return {
            "english": english_text,
            "chinese": chinese_text
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


# WebSocket 字幕连接
@app.websocket("/ws/subtitles")
async def subtitle_socket(websocket: WebSocket):
    await websocket.accept()

    active_connections.add(websocket)

    print(
        "字幕客户端已连接，当前连接数：",
        len(active_connections)
    )

    try:
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        active_connections.discard(websocket)

        print(
            "字幕客户端已断开，当前连接数：",
            len(active_connections)
        )


# 路由检查
print("当前注册的路由：")

for route in app.routes:
    print(route.path)

    if route.path == "/ws/subtitles":
        print("找到 WebSocket 路由！")
