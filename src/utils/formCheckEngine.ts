import {
  FormCheckReport,
  FormExerciseId,
  FormFaultGuide,
  FormSeverity,
  FramePoseSample,
  PoseLandmark,
  RepAnalysis,
} from '../types';

export interface FormExerciseMeta {
  id: FormExerciseId;
  label: string;
  shortLabel: string;
  emoji: string;
  exerciseActivityId: string;
  cameraAngleTip: string;
  primaryAngleLabel: string;
  secondaryAngleLabel: string;
  targetAngleRange: [number, number];
  referenceLineDesc: string;
}

export const FORM_EXERCISES: Record<FormExerciseId, FormExerciseMeta> = {
  squat: {
    id: 'squat',
    label: 'Squat (Gánh tạ / Không tạ)',
    shortLabel: 'Squat',
    emoji: '🏋️',
    exerciseActivityId: 'gym',
    cameraAngleTip: 'Đặt máy ngang hông, quay góc nghiêng 90° (bên trái hoặc phải), thấy rõ từ vai tới cổ chân.',
    primaryAngleLabel: 'Góc khớp gối',
    secondaryAngleLabel: 'Độ đổ lưng (so với thẳng đứng)',
    targetAngleRange: [70, 98],
    referenceLineDesc: 'Đường ngang song song mặt sàn qua gối & đường thẳng đứng qua cổ chân.',
  },
  pushup: {
    id: 'pushup',
    label: 'Chống đẩy (Push-up)',
    shortLabel: 'Chống đẩy',
    emoji: '💪',
    exerciseActivityId: 'gym',
    cameraAngleTip: 'Đặt máy sát mặt sàn, quay ngang toàn thân để thấy rõ vai, hông, cổ chân và khuỷu tay.',
    primaryAngleLabel: 'Góc khuỷu tay',
    secondaryAngleLabel: 'Góc thẳng thân (Vai–Hông–Cổ chân)',
    targetAngleRange: [70, 98],
    referenceLineDesc: 'Đường thẳng trục cơ thể nối từ vai xuống cổ chân.',
  },
  deadlift: {
    id: 'deadlift',
    label: 'Deadlift (Kéo tạ đòn / RDL)',
    shortLabel: 'Deadlift',
    emoji: '🔥',
    exerciseActivityId: 'gym',
    cameraAngleTip: 'Quay ngang 90° ngang tầm hông, đảm bảo lưng dưới, hông và cẳng chân không bị tạ che khuất.',
    primaryAngleLabel: 'Góc khớp hông',
    secondaryAngleLabel: 'Độ gập lưng (so với thẳng đứng)',
    targetAngleRange: [65, 95],
    referenceLineDesc: 'Đường thẳng đứng chuẩn qua cổ chân (trục di chuyển thanh tạ).',
  },
  bicep_curl: {
    id: 'bicep_curl',
    label: 'Cuốn tạ tay (Bicep Curl)',
    shortLabel: 'Cuốn tạ tay',
    emoji: '💪',
    exerciseActivityId: 'gym',
    cameraAngleTip: 'Quay ngang toàn bộ thân trên từ hông lên đầu, để thấy rõ khuỷu tay có bị lắc ra trước/sau không.',
    primaryAngleLabel: 'Góc khuỷu tay',
    secondaryAngleLabel: 'Độ lắc cánh tay trên',
    targetAngleRange: [30, 58],
    referenceLineDesc: 'Đường thẳng đứng cố định từ khớp vai xuống dọc theo cánh tay trên.',
  },
  upper_body: {
    id: 'upper_body',
    label: 'Thân trên & Máy tập (Vai / Ngực / Lưng)',
    shortLabel: 'Thân trên',
    emoji: '🏋️',
    exerciseActivityId: 'gym',
    cameraAngleTip: 'Đặt máy ngang vai hoặc hông, quay rõ vai, khuỷu tay, cổ tay và phần thân trên.',
    primaryAngleLabel: 'Góc mở khớp vai / tay',
    secondaryAngleLabel: 'Độ ổn định thân trên',
    targetAngleRange: [35, 115],
    referenceLineDesc: 'Đường thẳng đứng ổn định thân trên từ vai qua hông.',
  },
};

export const FORM_EXERCISE_LIST: FormExerciseMeta[] = [
  FORM_EXERCISES.squat,
  FORM_EXERCISES.pushup,
  FORM_EXERCISES.deadlift,
  FORM_EXERCISES.bicep_curl,
  FORM_EXERCISES.upper_body,
];

export const FORM_STATUS_COLORS: Record<FormSeverity, string> = {
  good: '#10B981',
  warn: '#F59E0B',
  bad: '#EF4444',
};

export const FORM_STATUS_LABELS: Record<FormSeverity, string> = {
  good: 'Thực hiện tốt',
  warn: 'Cần chú ý',
  bad: 'Cần điều chỉnh',
};

export const POSE_IDX = {
  NOSE: 0,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

export const SKELETON_CONNECTIONS: Array<[number, number]> = [
  [POSE_IDX.LEFT_SHOULDER, POSE_IDX.RIGHT_SHOULDER],
  [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW],
  [POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST],
  [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW],
  [POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST],
  [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_HIP],
  [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_HIP],
  [POSE_IDX.LEFT_HIP, POSE_IDX.RIGHT_HIP],
  [POSE_IDX.LEFT_HIP, POSE_IDX.LEFT_KNEE],
  [POSE_IDX.LEFT_KNEE, POSE_IDX.LEFT_ANKLE],
  [POSE_IDX.RIGHT_HIP, POSE_IDX.RIGHT_KNEE],
  [POSE_IDX.RIGHT_KNEE, POSE_IDX.RIGHT_ANKLE],
  [POSE_IDX.LEFT_ANKLE, POSE_IDX.LEFT_FOOT_INDEX],
  [POSE_IDX.RIGHT_ANKLE, POSE_IDX.RIGHT_FOOT_INDEX],
  [POSE_IDX.NOSE, POSE_IDX.LEFT_SHOULDER],
  [POSE_IDX.NOSE, POSE_IDX.RIGHT_SHOULDER],
];

const FAULT_LIBRARY: Record<string, Omit<FormFaultGuide, 'count'>> = {
  squat_shallow: {
    id: 'squat_shallow',
    severity: 'warn',
    title: 'Xuống chưa đủ sâu',
    detail: 'Góc gối đáy rep chưa đạt vùng song song (≤ 100°), làm giảm hiệu quả ăn vào mông và đùi sau.',
    fixSteps: [
      'Mở mũi chân nhẹ ra ngoài ~15–30° và đẩy hông xuống đều.',
      'Giữ gót chân bám chặt sàn; nếu bị gồng cổ chân có thể kê nhẹ gót 1–2 cm.',
      'Hít sâu gồng bụng (brace) trước khi hạ xuống để tự tin xuống sâu hơn.',
    ],
  },
  squat_lean: {
    id: 'squat_lean',
    severity: 'bad',
    title: 'Đổ thân trên quá nhiều về trước',
    detail: 'Góc lưng so với phương thẳng đứng vượt quá 48°, tăng áp lực lên cột sống thắt lưng.',
    fixSteps: [
      'Giữ ngực mở và mắt nhìn chếch về phía trước khoảng 2–3 mét.',
      'Gồng chặt cơ core (như chuẩn bị chịu đấm vào bụng) suốt đường đi lên/xuống.',
      'Giảm nhẹ mức tạ để tập kiểm soát trục trọng tâm trên giữa bàn chân.',
    ],
  },
  squat_good: {
    id: 'squat_good',
    severity: 'good',
    title: 'Biên độ & trục lưng tốt',
    detail: 'Hông xuống đạt chuẩn song song, lưng kiểm soát ổn định và gối theo sát trục cổ chân.',
    fixSteps: [
      'Duy trì nhịp chậm rãi: hạ 2–3 giây, dừng nhẹ 0.5 giây ở đáy rồi đạp lên dứt khoát.',
    ],
  },
  pushup_shallow: {
    id: 'pushup_shallow',
    severity: 'warn',
    title: 'Hạ ngực chưa đủ sâu',
    detail: 'Khuỷu tay chưa gập xuống ≤ 100°, làm giảm biên độ hoạt động của cơ ngực và tay sau.',
    fixSteps: [
      'Hạ ngực gần sát sàn (cách khoảng 1 nắm tay) trước khi đẩy lên.',
      'Khép khuỷu tay góc ~45° so với thân thay vì banh ngang 90°.',
    ],
  },
  pushup_hip_sag: {
    id: 'pushup_hip_sag',
    severity: 'bad',
    title: 'Võng hông / đẩy mông lệch trục',
    detail: 'Đường nối Vai – Hông – Cổ chân bị gập (> 18° lệch khỏi đường thẳng), dễ gây đau lưng dưới.',
    fixSteps: [
      'Siết chặt cơ mông và cơ bụng dưới để giữ thân thẳng như tấm ván.',
      'Nếu quá mệt, hãy hạ gối chống đẩy (knee push-up) thay vì để võng thắt lưng.',
    ],
  },
  pushup_good: {
    id: 'pushup_good',
    severity: 'good',
    title: 'Trục thân thẳng & biên độ chuẩn',
    detail: 'Vai, hông, cổ chân nằm gọn trên một đường thẳng và khuỷu tay gập sâu ổn định.',
    fixSteps: ['Giữ nhịp thở đều: hít vào khi hạ xuống, thở ra khi đẩy lên.'],
  },
  deadlift_shallow: {
    id: 'deadlift_shallow',
    severity: 'warn',
    title: 'Chưa đủ độ gập hông (hip hinge)',
    detail: 'Biên độ hông chưa xuống đủ sâu, làm giảm hiệu quả kéo đùi sau và mông.',
    fixSteps: [
      'Đẩy mông thẳng ra sau như đang đóng cửa bằng mông, giữ cẳng chân gần thẳng đứng.',
      'Thanh tạ/tay luôn đi sát cẳng chân trong suốt hành trình.',
    ],
  },
  deadlift_back: {
    id: 'deadlift_back',
    severity: 'bad',
    title: 'Thân trên gập quá thấp / dễ cong lưng',
    detail: 'Góc nghiêng lưng vượt ngưỡng an toàn (> 62°), cần ưu tiên giữ lưng phẳng và hông đủ cao.',
    fixSteps: [
      'Kéo vai xuống và ra sau (khóa cơ xô) trước khi nhấc tạ khỏi sàn.',
      'Giảm tải nếu thấy lưng dưới mỏi hơn mông/đùi sau.',
    ],
  },
  deadlift_good: {
    id: 'deadlift_good',
    severity: 'good',
    title: 'Kỹ thuật hip hinge ổn định',
    detail: 'Hông di chuyển nhịp nhàng và góc lưng được kiểm soát tốt.',
    fixSteps: ['Giữ chuyển động chậm khi hạ tạ để tối ưu kích thích cơ.'],
  },
  curl_incomplete: {
    id: 'curl_incomplete',
    severity: 'warn',
    title: 'Chưa gập hết biên độ lên trên',
    detail: 'Góc khuỷu tay ở đỉnh chưa đạt vùng co tối đa (≤ 60°).',
    fixSteps: [
      'Cuốn tạ lên chậm, siết chặt bắp tay trước khoảng 1 giây ở đỉnh.',
      'Hạ xuống có kiểm soát gần thẳng tay trước khi bắt đầu rep mới.',
    ],
  },
  curl_swing: {
    id: 'curl_swing',
    severity: 'bad',
    title: 'Lắc khuỷu tay / mượn đà vai',
    detail: 'Cánh tay trên lệch khỏi đường thẳng đứng (> 25°), chuyển lực sang vai trước và lưng.',
    fixSteps: [
      'Ghim chặt khuỷu tay sát hai bên sườn suốt rep.',
      'Giảm nhẹ mức tạ để cơ tay trước chịu tải trọn vẹn.',
    ],
  },
  curl_good: {
    id: 'curl_good',
    severity: 'good',
    title: 'Kiểm soát khuỷu tay rất tốt',
    detail: 'Cánh tay trên giữ gần như bất động và co đủ biên độ.',
    fixSteps: ['Thử thêm tempo hạ tạ 3 giây để tăng hiệu quả phát triển cơ.'],
  },
  upper_body_shallow: {
    id: 'upper_body_shallow',
    severity: 'warn',
    title: 'Biên độ kéo / ép chưa trọn vẹn',
    detail: 'Một số rep có biên độ mở khớp vai/tay ngắn hơn rõ rệt so với biên độ lớn nhất trong hiệp.',
    fixSteps: [
      'Đi chậm lại và kéo/ép đến hết tầm chuyển động tự nhiên của khớp vai.',
      'Giữ cơ mục tiêu căng nhẹ 0.5–1 giây ở điểm co tối đa trước khi thả về.',
    ],
  },
  upper_body_swing: {
    id: 'upper_body_swing',
    severity: 'bad',
    title: 'Lắc thân trên / mượn đà lưng',
    detail: 'Thân trên nghiêng/dao động vượt ngưỡng ổn định (> 28°), dễ san tải sang lưng dưới thay vì vai/ngực/lưng.',
    fixSteps: [
      'Tựa chắc ngực/lưng vào đệm máy và gồng nhẹ cơ bụng suốt hiệp tập.',
      'Giảm nhẹ mức tạ để giữ thân trên cố định, chỉ chuyển động khớp vai và cánh tay.',
    ],
  },
  upper_body_good: {
    id: 'upper_body_good',
    severity: 'good',
    title: 'Kiểm soát vai & thân trên ổn định',
    detail: 'Thân trên giữ vững trục, biên độ chuyển động đều giữa các rep.',
    fixSteps: ['Duy trì nhịp chậm rãi (2 giây phát lực, 2–3 giây kiểm soát trả về).'],
  },
};

export function calcAngleDeg(
  a: PoseLandmark,
  b: PoseLandmark,
  c: PoseLandmark
): number {
  const abx = a.x - b.x;
  const aby = a.y - b.y;
  const cbx = c.x - b.x;
  const cby = c.y - b.y;
  const dot = abx * cbx + aby * cby;
  const mag = Math.hypot(abx, aby) * Math.hypot(cbx, cby);
  if (mag < 1e-6) return 180;
  const cos = Math.min(1, Math.max(-1, dot / mag));
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

export function calcAngleFromVertical(
  top: PoseLandmark,
  bottom: PoseLandmark
): number {
  const dx = Math.abs(top.x - bottom.x);
  const dy = Math.abs(bottom.y - top.y);
  if (dy < 1e-6) return 90;
  return Math.round((Math.atan2(dx, dy) * 180) / Math.PI);
}

function getVisibility(lm: PoseLandmark | undefined): number {
  if (!lm) return 0;
  return typeof lm.visibility === 'number' ? lm.visibility : 1;
}

function pickBestSide(
  landmarks: PoseLandmark[],
  leftIds: number[],
  rightIds: number[]
): { side: 'left' | 'right'; valid: boolean } {
  const leftScores = leftIds.map((i) => getVisibility(landmarks[i]));
  const rightScores = rightIds.map((i) => getVisibility(landmarks[i]));
  const leftAvg = leftScores.reduce((a, b) => a + b, 0) / leftScores.length;
  const rightAvg = rightScores.reduce((a, b) => a + b, 0) / rightScores.length;
  const useLeft = leftAvg >= rightAvg;
  const chosenScores = useLeft ? leftScores : rightScores;
  const valid = chosenScores.every((s) => s >= 0.55);
  return { side: useLeft ? 'left' : 'right', valid };
}

function severityRank(s: FormSeverity): number {
  if (s === 'bad') return 2;
  if (s === 'warn') return 1;
  return 0;
}

function worstSeverity(a: FormSeverity, b: FormSeverity): FormSeverity {
  return severityRank(a) >= severityRank(b) ? a : b;
}

function evaluateFrame(
  exerciseId: FormExerciseId,
  landmarks: PoseLandmark[]
): Omit<FramePoseSample, 'timeSec' | 'landmarks'> {
  if (!landmarks || landmarks.length < 29) {
    return {
      primaryAngle: null,
      secondaryAngle: null,
      status: 'warn',
      activeFaults: [],
      side: 'left',
      valid: false,
    };
  }

  if (exerciseId === 'squat') {
    const { side, valid } = pickBestSide(
      landmarks,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_HIP, POSE_IDX.LEFT_KNEE, POSE_IDX.LEFT_ANKLE],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_HIP, POSE_IDX.RIGHT_KNEE, POSE_IDX.RIGHT_ANKLE]
    );
    const sh = landmarks[side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
    const hip = landmarks[side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
    const knee = landmarks[side === 'left' ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE];
    const ankle = landmarks[side === 'left' ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE];
    const kneeAngle = calcAngleDeg(hip, knee, ankle);
    const torsoLean = calcAngleFromVertical(sh, hip);

    const faults: string[] = [];
    let status: FormSeverity = 'good';
    if (torsoLean > 48) {
      faults.push('squat_lean');
      status = 'bad';
    } else if (torsoLean > 38) {
      status = 'warn';
    }
    return { primaryAngle: kneeAngle, secondaryAngle: torsoLean, status, activeFaults: faults, side, valid };
  }

  if (exerciseId === 'pushup') {
    const { side, valid } = pickBestSide(
      landmarks,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST, POSE_IDX.LEFT_HIP, POSE_IDX.LEFT_ANKLE],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST, POSE_IDX.RIGHT_HIP, POSE_IDX.RIGHT_ANKLE]
    );
    const sh = landmarks[side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
    const el = landmarks[side === 'left' ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
    const wr = landmarks[side === 'left' ? POSE_IDX.LEFT_WRIST : POSE_IDX.RIGHT_WRIST];
    const hip = landmarks[side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
    const ankle = landmarks[side === 'left' ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE];
    const elbowAngle = calcAngleDeg(sh, el, wr);
    const bodyAngle = calcAngleDeg(sh, hip, ankle);
    const deviation = Math.abs(180 - bodyAngle);

    const faults: string[] = [];
    let status: FormSeverity = 'good';
    if (deviation > 18) {
      faults.push('pushup_hip_sag');
      status = 'bad';
    } else if (deviation > 11) {
      status = 'warn';
    }
    return { primaryAngle: elbowAngle, secondaryAngle: deviation, status, activeFaults: faults, side, valid };
  }

  if (exerciseId === 'deadlift') {
    const { side, valid } = pickBestSide(
      landmarks,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_HIP, POSE_IDX.LEFT_KNEE, POSE_IDX.LEFT_ANKLE],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_HIP, POSE_IDX.RIGHT_KNEE, POSE_IDX.RIGHT_ANKLE]
    );
    const sh = landmarks[side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
    const hip = landmarks[side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
    const knee = landmarks[side === 'left' ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE];
    const hipAngle = calcAngleDeg(sh, hip, knee);
    const torsoLean = calcAngleFromVertical(sh, hip);

    const faults: string[] = [];
    let status: FormSeverity = 'good';
    if (torsoLean > 62) {
      faults.push('deadlift_back');
      status = 'bad';
    } else if (torsoLean > 54) {
      status = 'warn';
    }
    return { primaryAngle: hipAngle, secondaryAngle: torsoLean, status, activeFaults: faults, side, valid };
  }

  if (exerciseId === 'upper_body') {
    const { side, valid } = pickBestSide(
      landmarks,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST, POSE_IDX.LEFT_HIP],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST, POSE_IDX.RIGHT_HIP]
    );
    const sh = landmarks[side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
    const el = landmarks[side === 'left' ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
    const hip = landmarks[side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
    const shoulderAngle = calcAngleDeg(hip, sh, el);
    const torsoTilt = calcAngleFromVertical(sh, hip);

    const faults: string[] = [];
    let status: FormSeverity = 'good';
    if (torsoTilt > 32) {
      faults.push('upper_body_swing');
      status = 'bad';
    } else if (torsoTilt > 22) {
      status = 'warn';
    }
    return { primaryAngle: shoulderAngle, secondaryAngle: torsoTilt, status, activeFaults: faults, side, valid };
  }

  // bicep_curl
  const { side, valid } = pickBestSide(
    landmarks,
    [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST],
    [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST]
  );
  const sh = landmarks[side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
  const el = landmarks[side === 'left' ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
  const wr = landmarks[side === 'left' ? POSE_IDX.LEFT_WRIST : POSE_IDX.RIGHT_WRIST];
  const elbowAngle = calcAngleDeg(sh, el, wr);
  const upperArmSwing = calcAngleFromVertical(sh, el);

  const faults: string[] = [];
  let status: FormSeverity = 'good';
  if (upperArmSwing > 25) {
    faults.push('curl_swing');
    status = 'bad';
  } else if (upperArmSwing > 16) {
    status = 'warn';
  }
  return { primaryAngle: elbowAngle, secondaryAngle: upperArmSwing, status, activeFaults: faults, side, valid };
}

export function detectExerciseFromPose(
  rawFrames: Array<{ timeSec: number; landmarks: PoseLandmark[] }>
): FormExerciseId {
  let horizontalFrames = 0;
  let postureSamples = 0;
  let upperValidCount = 0;

  const kneeAngles: number[] = [];
  const hipAngles: number[] = [];
  const elbowAngles: number[] = [];
  const shoulderAngles: number[] = [];

  for (const rf of rawFrames) {
    const lms = rf.landmarks;
    if (!lms || lms.length < 29) continue;

    const fullBody = pickBestSide(
      lms,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_HIP, POSE_IDX.LEFT_KNEE, POSE_IDX.LEFT_ANKLE],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_HIP, POSE_IDX.RIGHT_KNEE, POSE_IDX.RIGHT_ANKLE]
    );
    if (fullBody.valid) {
      const sh = lms[fullBody.side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
      const hip = lms[fullBody.side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
      const knee = lms[fullBody.side === 'left' ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE];
      const ankle = lms[fullBody.side === 'left' ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE];

      postureSamples += 1;
      if (Math.abs(sh.x - ankle.x) > Math.abs(sh.y - ankle.y) * 1.1) {
        horizontalFrames += 1;
      }
      kneeAngles.push(calcAngleDeg(hip, knee, ankle));
      hipAngles.push(calcAngleDeg(sh, hip, knee));
    }

    const upper = pickBestSide(
      lms,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST, POSE_IDX.LEFT_HIP],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST, POSE_IDX.RIGHT_HIP]
    );
    if (upper.valid) {
      const sh = lms[upper.side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
      const el = lms[upper.side === 'left' ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
      const hip = lms[upper.side === 'left' ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP];
      upperValidCount += 1;
      shoulderAngles.push(calcAngleDeg(hip, sh, el));
    }

    const arm = pickBestSide(
      lms,
      [POSE_IDX.LEFT_SHOULDER, POSE_IDX.LEFT_ELBOW, POSE_IDX.LEFT_WRIST],
      [POSE_IDX.RIGHT_SHOULDER, POSE_IDX.RIGHT_ELBOW, POSE_IDX.RIGHT_WRIST]
    );
    if (arm.valid) {
      const sh = lms[arm.side === 'left' ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER];
      const el = lms[arm.side === 'left' ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW];
      const wr = lms[arm.side === 'left' ? POSE_IDX.LEFT_WRIST : POSE_IDX.RIGHT_WRIST];
      elbowAngles.push(calcAngleDeg(sh, el, wr));
    }
  }

  if (postureSamples > 0 && horizontalFrames > postureSamples * 0.5) {
    return 'pushup';
  }

  const kneeRange = kneeAngles.length > 0 ? Math.max(...kneeAngles) - Math.min(...kneeAngles) : 0;
  const minKnee = kneeAngles.length > 0 ? Math.min(...kneeAngles) : 180;
  const hipRange = hipAngles.length > 0 ? Math.max(...hipAngles) - Math.min(...hipAngles) : 0;
  const elbowRange = elbowAngles.length > 0 ? Math.max(...elbowAngles) - Math.min(...elbowAngles) : 0;
  const shoulderRange =
    shoulderAngles.length > 0 ? Math.max(...shoulderAngles) - Math.min(...shoulderAngles) : 0;

  if (kneeRange >= 30 && minKnee < 125) {
    return 'squat';
  }
  if (hipRange >= 25 && postureSamples >= rawFrames.length * 0.4) {
    return 'deadlift';
  }
  if (elbowRange >= 35 && shoulderRange < 35) {
    return 'bicep_curl';
  }
  if (
    upperValidCount >= rawFrames.length * 0.35 ||
    shoulderRange >= 18 ||
    upperValidCount > postureSamples
  ) {
    return 'upper_body';
  }
  return 'squat';
}

export function analyzePoseSequence(
  exerciseId: FormExerciseId,
  rawFrames: Array<{ timeSec: number; landmarks: PoseLandmark[] }>,
  durationSec: number,
  isDemo: boolean
): FormCheckReport {
  const meta = FORM_EXERCISES[exerciseId];
  const frames: FramePoseSample[] = rawFrames.map((rf) => {
    const evalRes = evaluateFrame(exerciseId, rf.landmarks);
    return {
      timeSec: rf.timeSec,
      landmarks: rf.landmarks,
      ...evalRes,
    };
  });

  const totalFrames = frames.length;
  const validList = frames.filter((f) => f.valid && f.primaryAngle !== null);
  const validFrames = validList.length;
  const validRatio = totalFrames > 0 ? validFrames / totalFrames : 0;

  const primaryAngles = validList.map((f) => f.primaryAngle as number);
  const minPrimaryAngle = primaryAngles.length > 0 ? Math.min(...primaryAngles) : 0;
  const maxPrimaryAngle = primaryAngles.length > 0 ? Math.max(...primaryAngles) : 0;

  // Rep state machine thresholds per exercise
  const cfg =
    exerciseId === 'squat'
      ? { startThresh: 152, enterThresh: 132, goodDepth: 100, backFault: 'squat_lean', shallowFault: 'squat_shallow', goodFault: 'squat_good' }
      : exerciseId === 'pushup'
        ? { startThresh: 152, enterThresh: 130, goodDepth: 100, backFault: 'pushup_hip_sag', shallowFault: 'pushup_shallow', goodFault: 'pushup_good' }
        : exerciseId === 'deadlift'
          ? { startThresh: 158, enterThresh: 132, goodDepth: 102, backFault: 'deadlift_back', shallowFault: 'deadlift_shallow', goodFault: 'deadlift_good' }
          : exerciseId === 'upper_body'
            ? { startThresh: 0, enterThresh: 0, goodDepth: 0, backFault: 'upper_body_swing', shallowFault: 'upper_body_shallow', goodFault: 'upper_body_good' }
            : { startThresh: 145, enterThresh: 112, goodDepth: 62, backFault: 'curl_swing', shallowFault: 'curl_incomplete', goodFault: 'curl_good' };

  const reps: RepAnalysis[] = [];
  if (exerciseId === 'upper_body') {
    // Adaptive range-based rep counting for gym machine / shoulder / chest / back videos
    const range = maxPrimaryAngle - minPrimaryAngle;
    if (range >= 20) {
      const lowLine = minPrimaryAngle + range * 0.35;
      const highLine = minPrimaryAngle + range * 0.68;
      let inRep = false;
      let repStartSec = 0;
      let extremeSec = 0;
      let repMin = 180;
      let repMax = 0;
      let secondaryPeak = 0;
      let repFaultSet = new Set<string>();

      for (const frame of validList) {
        const angle = frame.primaryAngle as number;
        const sec = frame.secondaryAngle ?? 0;
        if (!inRep) {
          if (angle <= lowLine) {
            inRep = true;
            repStartSec = frame.timeSec;
            extremeSec = frame.timeSec;
            repMin = angle;
            repMax = angle;
            secondaryPeak = sec;
            repFaultSet = new Set(frame.activeFaults);
          }
        } else {
          if (angle < repMin) {
            repMin = angle;
            extremeSec = frame.timeSec;
          }
          if (angle > repMax) repMax = angle;
          if (sec > secondaryPeak) secondaryPeak = sec;
          for (const flt of frame.activeFaults) repFaultSet.add(flt);
          if (angle >= highLine) {
            const excursion = Math.max(repMax, angle) - repMin;
            let status: FormSeverity = 'good';
            if (repFaultSet.has(cfg.backFault)) {
              status = 'bad';
            }
            if (excursion < Math.max(24, range * 0.65)) {
              repFaultSet.add(cfg.shallowFault);
              status = worstSeverity(status, 'warn');
            }
            reps.push({
              repNumber: reps.length + 1,
              startSec: Math.round(repStartSec * 10) / 10,
              bottomSec: Math.round(extremeSec * 10) / 10,
              endSec: Math.round(frame.timeSec * 10) / 10,
              bottomAngle: Math.round(repMin),
              secondaryPeak: Math.round(secondaryPeak),
              status,
              faults: Array.from(repFaultSet),
            });
            inRep = false;
          }
        }
      }
    }
  } else {
    let inRep = false;
    let repStartSec = 0;
    let bottomSec = 0;
    let bottomAngle = 180;
    let secondaryPeak = 0;
    let repFaultSet = new Set<string>();

    for (const frame of validList) {
      const angle = frame.primaryAngle as number;
      const sec = frame.secondaryAngle ?? 0;

      if (!inRep) {
        if (angle < cfg.enterThresh) {
          inRep = true;
          repStartSec = frame.timeSec;
          bottomSec = frame.timeSec;
          bottomAngle = angle;
          secondaryPeak = sec;
          repFaultSet = new Set(frame.activeFaults);
        }
      } else {
        if (angle < bottomAngle) {
          bottomAngle = angle;
          bottomSec = frame.timeSec;
        }
        if (sec > secondaryPeak) {
          secondaryPeak = sec;
        }
        for (const flt of frame.activeFaults) {
          repFaultSet.add(flt);
        }
        if (angle >= cfg.startThresh) {
          // Close rep
          let status: FormSeverity = 'good';
          if (repFaultSet.has(cfg.backFault)) {
            status = 'bad';
          }
          if (bottomAngle > cfg.goodDepth) {
            repFaultSet.add(cfg.shallowFault);
            status = worstSeverity(status, 'warn');
          }
          reps.push({
            repNumber: reps.length + 1,
            startSec: Math.round(repStartSec * 10) / 10,
            bottomSec: Math.round(bottomSec * 10) / 10,
            endSec: Math.round(frame.timeSec * 10) / 10,
            bottomAngle: Math.round(bottomAngle),
            secondaryPeak: Math.round(secondaryPeak),
            status,
            faults: Array.from(repFaultSet),
          });
          inRep = false;
        }
      }
    }
  }

  // Strict Data Sufficiency Gate ("Chỉ đưa ra đánh giá khi đủ dữ liệu")
  const insufficientReasons: string[] = [];
  if (validFrames < 15) {
    insufficientReasons.push(
      `Số khung hình nhận diện rõ khớp còn ít (${validFrames}/15 khung tối thiểu).`
    );
  }
  if (validRatio < 0.5) {
    insufficientReasons.push(
      `Tỷ lệ khung hình thấy rõ cơ thể mới đạt ${Math.round(validRatio * 100)}% (cần ≥ 50%).`
    );
  }
  if (reps.length === 0) {
    insufficientReasons.push(
      'Chưa phát hiện đủ 1 rep hoàn chỉnh — hãy thực hiện ít nhất 1–3 rep rõ biên độ trong video.'
    );
  }

  const sufficientData = insufficientReasons.length === 0;
  const filmingTips = [
    meta.cameraAngleTip,
    'Quay nơi đủ ánh sáng, tránh ngược sáng và hạn chế người/dụng cụ che ngang cơ thể.',
    'Giữ nguyên vị trí điện thoại cố định và thực hiện 2–5 rep trọn vẹn trong video 5–20 giây.',
  ];

  if (!sufficientData) {
    return {
      exerciseId,
      sufficientData: false,
      insufficientReasons,
      filmingTips,
      totalFrames,
      validFrames,
      validRatio,
      durationSec,
      repCount: 0,
      overallStatus: 'warn',
      overallScore: 0,
      primaryAngleLabel: meta.primaryAngleLabel,
      secondaryAngleLabel: meta.secondaryAngleLabel,
      targetAngleRange: meta.targetAngleRange,
      minPrimaryAngle,
      maxPrimaryAngle,
      reps: [],
      guides: [],
      frames,
      isDemo,
    };
  }

  // Aggregate fault guides
  const faultCounts = new Map<string, number>();
  let badReps = 0;
  let warnReps = 0;
  for (const r of reps) {
    if (r.status === 'bad') badReps += 1;
    else if (r.status === 'warn') warnReps += 1;
    for (const f of r.faults) {
      faultCounts.set(f, (faultCounts.get(f) ?? 0) + 1);
    }
  }

  const guides: FormFaultGuide[] = [];
  faultCounts.forEach((count, key) => {
    const def = FAULT_LIBRARY[key];
    if (def) {
      guides.push({ ...def, count });
    }
  });
  if (guides.length === 0) {
    const goodDef = FAULT_LIBRARY[cfg.goodFault];
    guides.push({ ...goodDef, count: reps.length });
  }
  guides.sort((a, b) => severityRank(b.severity) - severityRank(a.severity));

  const penalty = (badReps * 22 + warnReps * 10) / Math.max(1, reps.length);
  const overallScore = Math.round(Math.max(40, Math.min(100, 96 - penalty * 1.6)));
  const overallStatus: FormSeverity =
    badReps > 0 ? 'bad' : warnReps > 0 ? 'warn' : 'good';

  return {
    exerciseId,
    sufficientData: true,
    insufficientReasons: [],
    filmingTips,
    totalFrames,
    validFrames,
    validRatio,
    durationSec,
    repCount: reps.length,
    overallStatus,
    overallScore,
    primaryAngleLabel: meta.primaryAngleLabel,
    secondaryAngleLabel: meta.secondaryAngleLabel,
    targetAngleRange: meta.targetAngleRange,
    minPrimaryAngle,
    maxPrimaryAngle,
    reps,
    guides,
    frames,
    isDemo,
  };
}

function emptyLandmarks(): PoseLandmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.1 }));
}

function setLm(lms: PoseLandmark[], idx: number, x: number, y: number) {
  lms[idx] = { x, y, z: 0, visibility: 0.96 };
}

/**
 * Tạo dữ liệu 33 khớp MediaPipe mô phỏng chân thực (3 rep @ 10 FPS)
 * để người dùng xem ngay overlay xanh/cam/đỏ, đường tham chiếu, biểu đồ & hướng dẫn sửa lỗi.
 */
export function generateDemoPoseSequence(
  exerciseId: 'squat' | 'pushup'
): { frames: Array<{ timeSec: number; landmarks: PoseLandmark[] }>; durationSec: number } {
  const frames: Array<{ timeSec: number; landmarks: PoseLandmark[] }> = [];
  const fps = 10;
  const repDuration = 3.0; // 3s per rep -> 9s total (90 frames)
  const totalReps = 3;

  for (let rep = 0; rep < totalReps; rep++) {
    const steps = repDuration * fps;
    for (let i = 0; i < steps; i++) {
      const t = i / steps; // 0..1 within rep
      // Smooth sine-like descent and ascent
      const phase = Math.pow(Math.sin(t * Math.PI), 1.15);
      const timeSec = Math.round((rep * repDuration + i / fps) * 100) / 100;
      const lms = emptyLandmarks();

      if (exerciseId === 'squat') {
        // Rep 1: chuẩn (đạt ~85°, lưng thẳng 24°)
        // Rep 2: nông (chỉ xuống ~118°, cảnh báo cam)
        // Rep 3: đổ lưng quá nhiều (~54° so với thẳng đứng, lỗi đỏ)
        const depth = rep === 1 ? 0.55 : 1.0;
        const p = phase * depth;

        const ankleX = 0.52;
        const ankleY = 0.84;
        const footX = 0.62;
        const footY = 0.85;

        const kneeX = ankleX + 0.08 * p;
        const kneeY = 0.63 + 0.03 * p;

        const hipX = 0.50 - 0.16 * p;
        const hipY = 0.44 + 0.20 * p;

        const leanFactor = rep === 2 ? 0.25 : 0.095;
        const shX = hipX + leanFactor * p + 0.02;
        const shY = hipY - (0.24 - 0.08 * p * (rep === 2 ? 1.15 : 0.5));

        const noseX = shX + 0.045;
        const noseY = shY - 0.075;

        const wristX = shX + 0.06;
        const wristY = shY + 0.08;
        const elbowX = shX + 0.02;
        const elbowY = shY + 0.09;

        // Populate both left & right slightly offset for clean skeleton drawing
        for (const [side, ox] of [
          ['left', 0],
          ['right', -0.025],
        ] as const) {
          const s = side === 'left';
          setLm(lms, s ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER, shX + ox, shY);
          setLm(lms, s ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW, elbowX + ox, elbowY);
          setLm(lms, s ? POSE_IDX.LEFT_WRIST : POSE_IDX.RIGHT_WRIST, wristX + ox, wristY);
          setLm(lms, s ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP, hipX + ox, hipY);
          setLm(lms, s ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE, kneeX + ox, kneeY);
          setLm(lms, s ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE, ankleX + ox, ankleY);
          setLm(lms, s ? POSE_IDX.LEFT_FOOT_INDEX : POSE_IDX.RIGHT_FOOT_INDEX, footX + ox, footY);
        }
        setLm(lms, POSE_IDX.NOSE, noseX, noseY);
      } else {
        // Push-up:
        // Rep 1: chuẩn (thân thẳng, khuỷu tay xuống ~85°)
        // Rep 2: nông (khuỷu tay chỉ xuống ~116°, cam)
        // Rep 3: võng hông (đỏ)
        const depth = rep === 1 ? 0.56 : 1.0;
        const p = phase * depth;

        const ankleX = 0.22;
        const ankleY = 0.72;
        const wristX = 0.72;
        const wristY = 0.73;

        const shX = 0.69;
        const shY = 0.43 + 0.21 * p;

        const elbowX = shX - 0.065 * p;
        const elbowY = (shY + wristY) / 2 - 0.01;

        const kneeX = (ankleX + 0.46) / 2 + 0.01;
        const sagOffset = rep === 2 ? 0.095 * p : 0;
        const hipX = 0.46;
        const hipY = (ankleY + shY) / 2 + sagOffset;
        const kneeY = (ankleY + hipY) / 2 + sagOffset * 0.4;

        const noseX = shX + 0.07;
        const noseY = shY - 0.025;

        for (const [side, ox] of [
          ['left', 0],
          ['right', -0.018],
        ] as const) {
          const s = side === 'left';
          setLm(lms, s ? POSE_IDX.LEFT_SHOULDER : POSE_IDX.RIGHT_SHOULDER, shX + ox, shY);
          setLm(lms, s ? POSE_IDX.LEFT_ELBOW : POSE_IDX.RIGHT_ELBOW, elbowX + ox, elbowY);
          setLm(lms, s ? POSE_IDX.LEFT_WRIST : POSE_IDX.RIGHT_WRIST, wristX + ox, wristY);
          setLm(lms, s ? POSE_IDX.LEFT_HIP : POSE_IDX.RIGHT_HIP, hipX + ox, hipY);
          setLm(lms, s ? POSE_IDX.LEFT_KNEE : POSE_IDX.RIGHT_KNEE, kneeX + ox, kneeY);
          setLm(lms, s ? POSE_IDX.LEFT_ANKLE : POSE_IDX.RIGHT_ANKLE, ankleX + ox, ankleY);
          setLm(lms, s ? POSE_IDX.LEFT_FOOT_INDEX : POSE_IDX.RIGHT_FOOT_INDEX, ankleX - 0.02 + ox, ankleY + 0.03);
        }
        setLm(lms, POSE_IDX.NOSE, noseX, noseY);
      }

      frames.push({ timeSec, landmarks: lms });
    }
  }

  return { frames, durationSec: totalReps * repDuration };
}
