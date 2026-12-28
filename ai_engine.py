import os
import ctypes

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

DLL_PATH = os.path.join(
    BASE_DIR,
    "libs",
    "cuBLAS.and.cuDNN_CUDA12_win_v3"
)
os.environ["PATH"] = DLL_PATH + os.pathsep + os.environ["PATH"]
dll_dir = os.add_dll_directory(DLL_PATH)

ctypes.WinDLL(os.path.join(DLL_PATH, "cublas64_12.dll"))

# 2. 加载 Whisper
from faster_whisper import WhisperModel

print("正在加载 Whisper small 模型...")

whisper_model = WhisperModel(
    "small",
    device="cuda",
    compute_type="float16"
)

print("Whisper 加载成功！")

# 3. 加载 Argos Translate
# 必须在导入 Argos Translate 之前设置
os.environ["ARGOS_CHUNK_TYPE"] = "MINISBD"

import argostranslate.translate

print("AI 引擎初始化完成！")


# 4. 语音识别
def recognize_audio(audio_path):

    segments, info = whisper_model.transcribe(
        audio_path,
        language="en",
        beam_size=5
    )

    text = "".join(segment.text for segment in segments)

    return text.strip()


# 5. 英译中
def translate_text(text):

    if not text:
        return ""

    return argostranslate.translate.translate(
        text,
        "en",
        "zh"
    )