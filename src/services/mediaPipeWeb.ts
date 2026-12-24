import { Platform } from 'react-native';
import { PoseLandmark } from '../types';

const WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Cached PoseLandmarker instance across uploads in the same browser session
let cachedLandmarker: {
  detectForVideo: (
    video: HTMLVideoElement,
    timestampMs: number
  ) => { landmarks?: PoseLandmark[][] };
} | null = null;

async function getLandmarker() {
  if (cachedLandmarker) return cachedLandmarker;

  const vision = await import('@mediapipe/tasks-vision');
  const filesetResolver = await vision.FilesetResolver.forVisionTasks(WASM_URL);

  try {
    cachedLandmarker = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  } catch {
    // Fallback to CPU delegate when WebGL/GPU isn't available
    cachedLandmarker = await vision.PoseLandmarker.createFromOptions(filesetResolver, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  return cachedLandmarker;
}

function waitForEvent(el: HTMLVideoElement, eventName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const onOk = () => {
      cleanup();
      resolve();
    };
    const onErr = () => {
      cleanup();
      reject(new Error('Không thể đọc dữ liệu video. Hãy thử định dạng MP4 hoặc WebM.'));
    };
    const cleanup = () => {
      el.removeEventListener(eventName, onOk);
      el.removeEventListener('error', onErr);
    };
    el.addEventListener(eventName, onOk, { once: true });
    el.addEventListener('error', onErr, { once: true });
  });
}

export async function analyzeVideoWithMediaPipeWeb(
  videoUrl: string,
  onProgress?: (pct: number) => void
): Promise<{
  frames: Array<{ timeSec: number; landmarks: PoseLandmark[] }>;
  durationSec: number;
}> {
  if (Platform.OS !== 'web') {
    throw new Error('Phân tích video bằng MediaPipe chỉ hỗ trợ trực tiếp trên trình duyệt web.');
  }

  const landmarker = await getLandmarker();

  const video = document.createElement('video');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';
  video.preload = 'auto';

  await waitForEvent(video, 'loadedmetadata');

  const durationSec = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  if (durationSec <= 0.3) {
    throw new Error('Video quá ngắn để phân tích. Hãy tải video từ 3–30 giây.');
  }

  const targetFps = 10;
  const maxFrames = 180;
  const rawSteps = Math.max(1, Math.floor(durationSec * targetFps));
  const totalSteps = Math.min(maxFrames, rawSteps);
  const stepSec = durationSec / totalSteps;

  const frames: Array<{ timeSec: number; landmarks: PoseLandmark[] }> = [];
  let lastTimestampMs = -1;

  for (let i = 0; i <= totalSteps; i++) {
    const timeSec = Math.min(durationSec - 0.01, i * stepSec);
    video.currentTime = timeSec;
    await waitForEvent(video, 'seeked');

    let tsMs = Math.round(timeSec * 1000);
    if (tsMs <= lastTimestampMs) tsMs = lastTimestampMs + 1;
    lastTimestampMs = tsMs;

    const res = landmarker.detectForVideo(video, tsMs);
    const lms = res?.landmarks?.[0] ?? [];
    frames.push({ timeSec: Math.round(timeSec * 100) / 100, landmarks: lms });

    if (onProgress) {
      onProgress(Math.min(1, (i + 1) / (totalSteps + 1)));
    }
  }

  return { frames, durationSec };
}
