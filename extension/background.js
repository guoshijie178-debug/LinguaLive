
let creatingOffscreen = null;

// 确保后台音频处理页面已经创建
async function ensureOffscreenDocument() {
  const url = chrome.runtime.getURL("offscreen.html");

  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [url]
  });

  if (contexts.length > 0) {
    return;
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["USER_MEDIA"],
    justification: "处理当前视频标签页的音频并发送给本地 AI 服务"
  });

  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

// 点击扩展图标时启动音频采集
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) {
    return;
  }

  try {
    console.log("LinguaLive：正在获取标签页音频权限");

    const streamId = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tab.id
    });

    await ensureOffscreenDocument();

    await chrome.runtime.sendMessage({
      target: "offscreen",
      type: "START_CAPTURE",
      streamId: streamId
    });

    console.log("LinguaLive：已发送音频采集指令");

  } catch (error) {
    console.error("LinguaLive 启动失败：", error);
  }
});
