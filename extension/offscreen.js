
let audioContext = null;
let mediaStream = null;
let processor = null;
let audioSource = null;

let audioBuffer = [];
let bufferedSamples = 0;
let requestQueue = Promise.resolve();

const CHUNK_SECONDS = 1.5;

chrome.runtime.onMessage.addListener((message) => {
  if (message.target !== "offscreen") {
    return;
  }

  if (message.type === "START_CAPTURE") {
    startCapture(message.streamId).catch(error => {
      console.error("LinguaLive 音频采集失败：", error);
    });
  }
});

async function startCapture(streamId) {
  if (audioContext) {
    console.log("LinguaLive：音频采集已经启动");
    return;
  }

  console.log("LinguaLive：正在启动音频采集");

  mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId
      }
    },
    video: false
  });

  audioContext = new AudioContext();

await audioContext.resume();

audioSource = audioContext.createMediaStreamSource(mediaStream);
  processor = audioContext.createScriptProcessor(4096, 1, 1);

  audioSource.connect(processor);
  processor.connect(audioContext.destination);

 processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);

    // 将输入音频复制到输出缓冲区，恢复视频声音
    const output = event.outputBuffer.getChannelData(0);
    output.set(input);

    const copy = new Float32Array(input);
    audioBuffer.push(copy);
    bufferedSamples += copy.length;

    const chunkSize = audioContext.sampleRate * CHUNK_SECONDS;

    while (bufferedSamples >= chunkSize) {
      const chunk = takeAudioSamples(chunkSize);

      requestQueue = requestQueue
        .then(() => sendAudio(chunk, audioContext.sampleRate))
        .catch(error => {
          console.error("LinguaLive 音频发送失败：", error);
        });
    }
  };

  console.log("LinguaLive：音频采集已启动");
}

// 从缓存中取出指定数量的音频样本
function takeAudioSamples(count) {
  const result = new Float32Array(count);

  let offset = 0;

  while (offset < count) {
    const first = audioBuffer[0];
    const remaining = count - offset;

    if (first.length <= remaining) {
      result.set(first, offset);
      offset += first.length;
      audioBuffer.shift();
    } else {
      result.set(first.subarray(0, remaining), offset);
      audioBuffer[0] = first.subarray(remaining);
      offset += remaining;
    }
  }

  bufferedSamples -= count;

  return result;
}

// 将 Float32 音频转换成 WAV
function createWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  function writeString(offset, text) {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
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

// 发送音频给本地 Python 后端
async function sendAudio(samples, sampleRate) {
  const wavBlob = createWav(samples, sampleRate);

  const formData = new FormData();
  formData.append("file", wavBlob, "audio.wav");

  try {
    const response = await fetch(
      "http://127.0.0.1:8000/translate",
      {
        method: "POST",
        body: formData
      }
    );

    if (!response.ok) {
      throw new Error("后端响应错误：" + response.status);
    }

    const result = await response.json();

    console.log("LinguaLive：音频处理完成", result);

  } catch (error) {
    console.error("LinguaLive：发送音频失败", error);
  }
}
