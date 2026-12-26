
const micButton = document.getElementById("micButton");
const micText = document.getElementById("micText");

const status = document.getElementById("status");
const statusText = document.getElementById("statusText");

const sourceText = document.getElementById("sourceText");
const targetText = document.getElementById("targetText");

let videoStream = null;
let audioContext = null;
let audioProcessor = null;
let audioSource = null;
let isCapturing = false;

// 音频缓冲区
let audioBuffers = [];
let audioLength = 0;
// 保存上一段识别结果，用于字幕去重
let lastEnglishChunk = "";
let lastChineseChunk = "";

// 每段音频时长
const CHUNK_SECONDS = 3;
// 去除相邻音频片段之间重复的文字

function removeOverlap(previous, current) {
  previous = previous.trim();
  current = current.trim();

  if (!previous) return current;
  if (!current) return "";

  const oldWords = previous.split(/\s+/);
  const newWords = current.split(/\s+/);

  const maxOverlap = Math.min(oldWords.length, newWords.length);

  // 至少匹配两个连续单词，避免误删
  for (let i = maxOverlap; i >= 2; i--) {
    const oldPart = oldWords
      .slice(-i)
      .join(" ")
      .toLowerCase()
      .replace(/[.,!?;:]+$/g, "");

    const newPart = newWords
      .slice(0, i)
      .join(" ")
      .toLowerCase()
      .replace(/[.,!?;:]+$/g, "");

    if (oldPart === newPart) {
      return newWords.slice(i).join(" ");
    }
  }

  return current;
}


// 请求队列，避免多个识别任务同时占用 GPU
let requestQueue = Promise.resolve();


// 更新界面
function updateStatus(recording) {
  if (recording) {
    micButton.classList.add("recording");
    status.classList.add("recording");
    micText.textContent = "停止监听视频";
  } else {
    micButton.classList.remove("recording");
    status.classList.remove("recording");
    micText.textContent = "选择视频标签页";
  }
}


// 将 PCM 音频转换成 WAV
function createWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(offset, str) {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  }

  writeString(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;

  for (let i = 0; i < samples.length; i++) {
    const sample = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      offset,
      sample < 0 ? sample * 32768 : sample * 32767,
      true
    );
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}


// 发送音频到后端
async function sendAudio(samples, sampleRate) {
  const wavBlob = createWav(samples, sampleRate);

  const formData = new FormData();
  formData.append("file", wavBlob, "audio.wav");

  try {
    statusText.textContent = "AI 正在识别和翻译……";

    const response = await fetch(
      "http://127.0.0.1:8000/translate",
      {
        method: "POST",
        body: formData
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.detail || "后端处理失败");
    }

    const result = await response.json();

   // 英文字幕去重

if (result.english) {
  const cleanEnglish = removeOverlap(
    lastEnglishChunk,
    result.english
  );

  if (cleanEnglish) {
    sourceText.textContent +=
      (sourceText.textContent ? "\n" : "") + cleanEnglish;
  }

  lastEnglishChunk = result.english;
}

if (result.chinese) {
  const cleanChinese = removeOverlap(
    lastChineseChunk,
    result.chinese
  );

  if (cleanChinese) {
    targetText.textContent +=
      (targetText.textContent ? "\n" : "") + cleanChinese;
  }

  lastChineseChunk = result.chinese;
}


    statusText.textContent = "翻译成功，继续监听……";

  } catch (error) {
    console.error("音频处理失败：", error);
    statusText.textContent =
      "处理失败：" + error.message;
  }
}



// 处理音频缓冲区
function processAudio(event) {
  if (!isCapturing) return;

  const input = event.inputBuffer.getChannelData(0);

  // 复制音频数据，避免缓冲区被浏览器复用
  audioBuffers.push(new Float32Array(input));
  audioLength += input.length;

  const sampleRate = audioContext.sampleRate;
  const requiredLength = sampleRate * CHUNK_SECONDS;

  // 保留上一段最后 0.8 秒音频
  const overlapLength = Math.floor(sampleRate * 0.8);

  if (audioLength >= requiredLength) {
    const samples = new Float32Array(audioLength);

    let offset = 0;

    for (const buffer of audioBuffers) {
      samples.set(buffer, offset);
      offset += buffer.length;
    }

    // 发送当前音频
    requestQueue = requestQueue.then(() =>
      sendAudio(samples, sampleRate)
    );

    // 保留末尾 0.8 秒，作为下一段的开头
    const overlapSamples = samples.slice(
      samples.length - overlapLength
    );

    audioBuffers = [overlapSamples];
    audioLength = overlapSamples.length;
  }
}



// 开始采集
async function startCapture() {
  try {
    statusText.textContent = "正在请求标签页共享权限……";

    videoStream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true
    });

    const audioTracks = videoStream.getAudioTracks();

    if (audioTracks.length === 0) {
      videoStream.getTracks().forEach(track => track.stop());
      videoStream = null;

      statusText.textContent =
        "没有获取到音频，请重新选择标签页并开启共享音频";

      return;
    }

    audioContext = new AudioContext();

    await audioContext.resume();

    const audioStream = new MediaStream(audioTracks);

    audioSource = audioContext.createMediaStreamSource(audioStream);

    audioProcessor = audioContext.createScriptProcessor(
      4096,
      1,
      1
    );

    const mute = audioContext.createGain();
    mute.gain.value = 0;

    audioProcessor.onaudioprocess = processAudio;

    audioSource.connect(audioProcessor);
    audioProcessor.connect(mute);
    mute.connect(audioContext.destination);

    audioBuffers = [];
    audioLength = 0;
    requestQueue = Promise.resolve();

    isCapturing = true;
    updateStatus(true);

    sourceText.textContent = "正在等待英文语音……";
    targetText.textContent = "等待中文翻译……";

    statusText.textContent =
      "音频连接成功，正在监听……";

    console.log("视频音频采集成功！");
    console.log("采样率：", audioContext.sampleRate);

    videoStream.getVideoTracks()[0].addEventListener(
      "ended",
      stopCapture
    );

  } catch (error) {
    console.error("采集失败：", error);

    statusText.textContent =
      "采集失败：" + error.message;

    stopCapture();
  }
}


// 停止采集
async function stopCapture() {
  isCapturing = false;

  if (audioProcessor) {
    audioProcessor.disconnect();
    audioProcessor.onaudioprocess = null;
    audioProcessor = null;
  }

  if (audioSource) {
    audioSource.disconnect();
    audioSource = null;
  }

  if (videoStream) {
    videoStream.getTracks().forEach(track => track.stop());
    videoStream = null;
  }

  if (audioContext) {
    await audioContext.close();
    audioContext = null;
  }

  audioBuffers = [];
  audioLength = 0;

  updateStatus(false);
  statusText.textContent = "已停止视频监听";
}


// 按钮事件
micButton.addEventListener("click", function () {
  if (isCapturing) {
    stopCapture();
  } else {
    startCapture();
  }
});

