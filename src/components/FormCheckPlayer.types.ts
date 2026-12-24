import { FormCheckReport, FormExerciseId } from '../types';

export interface FormCheckPlayerProps {
  exerciseId: FormExerciseId;
  report: FormCheckReport | null;
  videoUri: string | null;
  currentTimeSec: number;
  onTimeChange: (timeSec: number) => void;
  onPickVideoFromNative?: () => void;
  analyzing?: boolean;
  analyzeProgress?: number;
}
