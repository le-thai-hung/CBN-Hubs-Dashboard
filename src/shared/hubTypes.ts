export const PROJECT_NAMES = [
  'School of life',
  'Quyển Sách Thần Kỳ',
  'Super5',
  'Sinh kế',
  'CHV',
] as const;

export type ProjectName = (typeof PROJECT_NAMES)[number];

export type HealthLevel =
  | 'Yếu'
  | 'Hơi yếu'
  | 'Trung bình'
  | 'Khá'
  | 'Tốt'
  | 'Rất tốt';

export const HEALTH_LEVELS: HealthLevel[] = [
  'Yếu',
  'Hơi yếu',
  'Trung bình',
  'Khá',
  'Tốt',
  'Rất tốt',
];

export type PopupContentType = 'video' | 'text';

export interface PopupContent {
  title: string;
  contentType: PopupContentType;
  body: string;
  youtubeUrl?: string;
  imageUrl?: string;
}

export interface ProjectMetric {
  label: string;
  value: number;
}

export interface HubProjectData {
  name: ProjectName;
  active: boolean;
  metrics: ProjectMetric[];
  testimony: PopupContent;
}

export interface HealthBreakdown {
  activeProjectsCount: number;
  activeProjectsScore: number; // max 40
  classFrequencyLabel: string;
  classFrequencyScore: number; // 1..5 -> max 30
  testimonyFrequencyLabel: string;
  testimonyFrequencyScore: number; // 1..5 -> max 30
  totalScore: number; // 0..100
  level: HealthLevel;
  barPercent: number; // 0..100 position along spectrum bar
}

export interface HubData {
  id: string;
  name: string;
  province: string;
  address: string;
  totalBeneficiaries: number;
  month: string;
  health: HealthBreakdown;
  projects: Record<ProjectName, HubProjectData>;
}

export interface DashboardPayload {
  hubs: HubData[];
  projectInfos: Record<ProjectName, PopupContent>;
  month: string;
  availableMonths?: string[];
  lastUpdated: string;
  sourceUrl: string;
  dataHash?: string;
}

/**
 * Công thức chính xác Tổng số người thụ hưởng:
 * = Số thiếu nhi (School of life)
 * + Số thiếu nhi (Quyển Sách Thần Kỳ)
 * + Số ấu nhi (Super5)
 * + Số hộ gia đình được hỗ trợ (Sinh kế, mỗi hộ = 1 người)
 * + Số tình nguyện viên (CHV)
 * + Số người thụ hưởng (CHV)
 */
export function computeTotalBeneficiaries(
  projects: Record<ProjectName, HubProjectData>,
): number {
  let total = 0;

  const sol = projects['School of life'];
  if (sol?.active) {
    total += sol.metrics[0]?.value ?? 0; // Số thiếu nhi
  }

  const qstk = projects['Quyển Sách Thần Kỳ'];
  if (qstk?.active) {
    total += qstk.metrics[0]?.value ?? 0; // Số thiếu nhi
  }

  const super5 = projects['Super5'];
  if (super5?.active) {
    total += super5.metrics[0]?.value ?? 0; // Số ấu nhi
  }

  const sinhKe = projects['Sinh kế'];
  if (sinhKe?.active) {
    total += sinhKe.metrics[0]?.value ?? 0; // Số hộ gia đình được hỗ trợ (1 hộ = 1 người)
  }

  const chv = projects['CHV'];
  if (chv?.active) {
    total += chv.metrics[0]?.value ?? 0; // Số tình nguyện viên
    total += chv.metrics[1]?.value ?? 0; // Số người thụ hưởng
  }

  return total;
}

export function normalizeHealthLevel(raw?: string): HealthLevel | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'yếu' || cleaned === 'yeu') return 'Yếu';
  if (cleaned === 'hơi yếu' || cleaned === 'hoi yeu') return 'Hơi yếu';
  if (cleaned === 'trung bình' || cleaned === 'trung binh') return 'Trung bình';
  if (cleaned === 'khá' || cleaned === 'kha') return 'Khá';
  if (cleaned === 'tốt' || cleaned === 'tot') return 'Tốt';
  if (cleaned === 'rất tốt' || cleaned === 'rat tot') return 'Rất tốt';
  return null;
}

export function healthLevelToPercent(level: HealthLevel): number {
  switch (level) {
    case 'Yếu':
      return 8;
    case 'Hơi yếu':
      return 24;
    case 'Trung bình':
      return 44;
    case 'Khá':
      return 64;
    case 'Tốt':
      return 84;
    case 'Rất tốt':
      return 96;
  }
}

export function scoreToHealthLevel(totalScore: number): HealthLevel {
  if (totalScore >= 90) return 'Rất tốt';
  if (totalScore >= 75) return 'Tốt';
  if (totalScore >= 60) return 'Khá';
  if (totalScore >= 45) return 'Trung bình';
  if (totalScore >= 30) return 'Hơi yếu';
  return 'Yếu';
}

export function computeHealthBreakdown(params: {
  activeProjectsCount: number;
  classFrequencyRaw: number | string;
  testimonyFrequencyRaw: number | string;
  manualOverride?: string;
}): HealthBreakdown {
  const activeCount = Math.max(0, Math.min(5, params.activeProjectsCount));
  const activeProjectsScore = Math.round((activeCount / 5) * 40);

  const parseFreq = (val: number | string, unit: string): { score: number; label: string } => {
    if (typeof val === 'number' && !Number.isNaN(val)) {
      const clamped = Math.max(1, Math.min(5, val));
      return {
        score: clamped,
        label: `${clamped}/5 (${unit})`,
      };
    }
    const str = String(val ?? '').trim();
    const numMatch = str.match(/\d+(\.\d+)?/);
    const parsedNum = numMatch ? Number(numMatch[0]) : 3;
    const clamped = Math.max(1, Math.min(5, parsedNum));
    return {
      score: clamped,
      label: str || `${clamped}/5`,
    };
  };

  const classFreq = parseFreq(params.classFrequencyRaw, 'buổi/tuần');
  const testimonyFreq = parseFreq(params.testimonyFrequencyRaw, 'lời chứng/tháng');

  const classPts = Math.round((classFreq.score / 5) * 30);
  const testimonyPts = Math.round((testimonyFreq.score / 5) * 30);
  const totalScore = Math.max(0, Math.min(100, activeProjectsScore + classPts + testimonyPts));

  const override = normalizeHealthLevel(params.manualOverride);
  const level = override ?? scoreToHealthLevel(totalScore);
  const barPercent = override
    ? healthLevelToPercent(override)
    : Math.max(6, Math.min(96, totalScore));

  return {
    activeProjectsCount: activeCount,
    activeProjectsScore,
    classFrequencyLabel: classFreq.label,
    classFrequencyScore: classFreq.score,
    testimonyFrequencyLabel: testimonyFreq.label,
    testimonyFrequencyScore: testimonyFreq.score,
    totalScore,
    level,
    barPercent,
  };
}

export function extractYoutubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        return trimmed;
      }
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/shorts/')[1]?.split('/')[0];
        return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
      }
      const id = parsed.searchParams.get('v');
      return id ? `https://www.youtube.com/embed/${id}?rel=0` : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeProvinceName(name: string, ma?: string): string {
  // GeoJSON feature Ma "31" has coordinates in Mekong Delta (Đồng Tháp / Tiền Giang)
  // but its property TinhThanh was mistakenly labeled "Lạng Sơn".
  if (ma === '31') return 'Đồng Tháp';
  return name.trim();
}

/**
 * Converts a shared Google Drive file URL (`https://drive.google.com/file/d/ID/view`
 * or `https://drive.google.com/open?id=ID`) into a direct embeddable image URL.
 */
export function normalizeDriveImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname === 'drive.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      const id = fileMatch?.[1] ?? parsed.searchParams.get('id');
      if (id) {
        return `https://drive.google.com/thumbnail?id=${id}&sz=w1600`;
      }
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

