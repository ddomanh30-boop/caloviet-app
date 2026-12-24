import { FormCheckReport, FormExerciseId, PoseLandmark } from '../types';

export interface NativePoseDonePayload {
  frames: Array<{ timeSec: number; landmarks: PoseLandmark[] }>;
  durationSec: number;
}

export interface FormCheckPlayerProps {
  exerciseId: FormExerciseId;
  report: FormCheckReport | null;
  videoUri: string | null;
  currentTimeSec: number;
  onTimeChange: (timeSec: number) => void;
  onPickVideoFromNative?: () => void;
  analyzing?: boolean;
  analyzeProgress?: number;
  nativeRemoteVideoUrl?: string | null;
  backendUrl?: string;
  onNativePoseProgress?: (pct: number) => void;
  onNativePoseDone?: (payload: NativePoseDonePayload) => void;
  onNativePoseError?: (message: string) => void;
}
