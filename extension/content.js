
const subtitleBox = document.createElement("div");
subtitleBox.id = "lingualive-subtitle";

const englishLine = document.createElement("div");
englishLine.id = "lingualive-english";
englishLine.textContent = "等待英文语音……";

const chineseLine = document.createElement("div");
chineseLine.id = "lingualive-chinese";
chineseLine.textContent = "等待中文翻译……";

subtitleBox.appendChild(englishLine);
subtitleBox.appendChild(chineseLine);

// 将字幕放到网页主体
document.body.appendChild(subtitleBox);


// ==============================
// WebSocket：接收实时翻译字幕
// ==============================

let ws;

function connectWebSocket() {
    ws = new WebSocket("ws://127.0.0.1:8000/ws/subtitles");

    ws.onopen = () => {
        console.log("LinguaLive 字幕连接成功！");
        englishLine.textContent = "已连接，等待英文语音……";
        chineseLine.textContent = "等待中文翻译……";
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);

            if (data.english !== undefined) {
                englishLine.textContent = data.english;
            }

            if (data.chinese !== undefined) {
                chineseLine.textContent = data.chinese;
            }

            console.log("收到实时字幕：", data);

        } catch (error) {
            console.error("字幕解析失败：", error);
        }
    };

    ws.onerror = (error) => {
        console.error("LinguaLive WebSocket 连接错误：", error);
    };

    ws.onclose = () => {
        console.log("字幕连接断开，3秒后重新连接……");
        setTimeout(connectWebSocket, 3000);
    };
}

connectWebSocket();


// ==============================
// 查找当前网页的主视频
// ==============================

function findMainVideo() {
    const videos = [...document.querySelectorAll("video")];

    return videos
        .filter(video => {
            const rect = video.getBoundingClientRect();
            return rect.width > 100 && rect.height > 100;
        })
        .sort((a, b) => {
            const rectA = a.getBoundingClientRect();
            const rectB = b.getBoundingClientRect();

            return rectB.width * rectB.height -
                   rectA.width * rectA.height;
        })[0];
}


// ==============================
// 根据视频位置调整字幕
// ==============================

function updateSubtitlePosition() {
    const video = findMainVideo();

    if (!video) {
        subtitleBox.style.display = "none";
        return;
    }

    const rect = video.getBoundingClientRect();

    subtitleBox.style.display = "block";
    subtitleBox.style.position = "fixed";
    subtitleBox.style.left =
        `${rect.left + rect.width / 2}px`;

    subtitleBox.style.top =
        `${rect.top + rect.height * 0.75}px`;

    subtitleBox.style.transform = "translateX(-50%)";

    subtitleBox.style.width =
        `${Math.min(rect.width * 0.9, 1000)}px`;
}


// 定期更新字幕位置
updateSubtitlePosition();

setInterval(updateSubtitlePosition, 200);

window.addEventListener("scroll", updateSubtitlePosition);
window.addEventListener("resize", updateSubtitlePosition);
