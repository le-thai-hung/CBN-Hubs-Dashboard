import crypto from 'crypto';
import { APPS_SCRIPT_API_URL } from '../src/config/excelSource.ts';
import {
  computeHealthBreakdown,
  computeTotalBeneficiaries,
  normalizeDriveImageUrl,
  PROJECT_NAMES,
  type DashboardPayload,
  type HubData,
  type HubProjectData,
  type PopupContent,
  type ProjectMetric,
  type ProjectName,
} from '../src/shared/hubTypes.ts';
import { resolveHubProvince } from '../src/shared/provinceResolver.ts';

type ProjectCode = 'SOL' | 'QSTK' | 'S5' | 'SK' | 'CHV';

const PROJECT_CODE_MAP: Record<ProjectCode, ProjectName> = {
  SOL: 'School of life',
  QSTK: 'Quyển Sách Thần Kỳ',
  S5: 'Super5',
  SK: 'Sinh kế',
  CHV: 'CHV',
};

const ALLOWED_API_HOSTS = ['script.google.com', 'script.googleusercontent.com'];

function assertSafeAppsScriptUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Đường dẫn API Google Apps Script không hợp lệ.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ kết nối API qua giao thức HTTPS bảo mật.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_API_HOSTS.includes(host)) {
    throw new Error(
      'Đường dẫn API phải thuộc Google Apps Script (script.google.com).',
    );
  }

  return parsed;
}

function normalizeHeader(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function getRawField(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const target = normalizeHeader(candidate);
    const found = keys.find((k) => normalizeHeader(k) === target);
    if (found && row[found] !== undefined && row[found] !== null) {
      return row[found];
    }
  }
  return undefined;
}

function getField(row: Record<string, unknown>, candidates: string[]): string {
  const val = getRawField(row, candidates);
  if (val === undefined || val === null) return '';
  return String(val).normalize('NFC').trim();
}

function parseSheetNumber(val: unknown, fallback = 0): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : fallback;
  }
  const raw = String(val ?? '').trim();
  if (!raw) return fallback;

  const compact = raw.replace(/\s+/g, '');
  // Handle Vietnamese thousands separator like "1.200" or "1.200.000"
  if (/^-?\d{1,3}(\.\d{3})+$/.test(compact)) {
    const parsed = Number(compact.replace(/\./g, ''));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  // Handle English thousands separator like "1,200" or "1,200.5"
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(compact)) {
    const parsed = Number(compact.replace(/,/g, ''));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  // Handle decimal comma like "12,5"
  if (/^-?\d+,\d+$/.test(compact)) {
    const parsed = Number(compact.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  const parsed = Number(compact);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getNumberField(row: Record<string, unknown>, candidates: string[], fallback = 0): number {
  const val = getRawField(row, candidates);
  if (val === undefined || val === null || val === '') return fallback;
  return parseSheetNumber(val, fallback);
}

function sanitizeMediaUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function normalizeYearMonth(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}$/.test(trimmed)) return trimmed;
  const mmYyyy = trimmed.match(/^(\d{1,2})\/(\d{4})$/);
  if (mmYyyy) {
    return `${mmYyyy[2]}-${mmYyyy[1].padStart(2, '0')}`;
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-\d{2}/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2]}`;
  }
  return trimmed;
}

function isTruthyFlag(raw: string, defaultWhenEmpty = false): boolean {
  const val = raw.normalize('NFC').trim().toLowerCase();
  if (!val) return defaultWhenEmpty;
  if (
    val === 'không' ||
    val === 'khong' ||
    val === 'no' ||
    val === 'false' ||
    val === '0' ||
    val === 'ẩn' ||
    val === 'an' ||
    val === 'tạm dừng'
  ) {
    return false;
  }
  return (
    val === 'có' ||
    val === 'co' ||
    val === 'yes' ||
    val === 'true' ||
    val === '1' ||
    val === 'hoạt động' ||
    val === 'hoat dong' ||
    val === 'hiện' ||
    val === 'hien'
  );
}

function matchProjectCodeOrName(raw: string): ProjectName | null {
  const normalized = raw.normalize('NFC').trim();
  const upper = normalized.toUpperCase();
  if (upper in PROJECT_CODE_MAP) {
    return PROJECT_CODE_MAP[upper as ProjectCode];
  }
  const lower = normalized.toLowerCase();
  for (const name of PROJECT_NAMES) {
    if (name.toLowerCase() === lower) return name;
  }
  if (lower.includes('school') || lower === 'sol') return 'School of life';
  if (lower.includes('sách') || lower.includes('sach') || lower.includes('magic') || lower === 'qstk') {
    return 'Quyển Sách Thần Kỳ';
  }
  if (lower.includes('super') || lower === 's5') return 'Super5';
  if (lower.includes('sinh') || lower === 'sk') return 'Sinh kế';
  if (lower.includes('chv')) return 'CHV';
  return null;
}

function buildMetricsForProject(
  pName: ProjectName,
  values: {
    solChildren: number;
    solDiscipled: number;
    qstkChildren: number;
    qstkSessions: number;
    super5Kids: number;
    livelihoodHouseholds: number;
    chvVolunteers: number;
    chvBeneficiaries: number;
    chvBelievers: number;
  },
): ProjectMetric[] {
  switch (pName) {
    case 'School of life':
      return [
        { label: 'Số thiếu nhi:', value: values.solChildren },
        { label: 'Số thiếu nhi được môn đồ hóa:', value: values.solDiscipled },
      ];
    case 'Quyển Sách Thần Kỳ':
      return [
        { label: 'Số thiếu nhi:', value: values.qstkChildren },
        { label: 'Số buổi học trong tháng:', value: values.qstkSessions },
      ];
    case 'Super5':
      return [{ label: 'Số ấu nhi:', value: values.super5Kids }];
    case 'Sinh kế':
      return [{ label: 'Số hộ gia đình được hỗ trợ:', value: values.livelihoodHouseholds }];
    case 'CHV':
      return [
        { label: 'Số tình nguyện viên:', value: values.chvVolunteers },
        { label: 'Số người thụ hưởng:', value: values.chvBeneficiaries },
        { label: 'Số người tin nhận Chúa:', value: values.chvBelievers },
      ];
  }
}

export function getConfiguredSourceUrl(): string {
  const configUrl = APPS_SCRIPT_API_URL.trim();
  if (configUrl) return configUrl;
  return (process.env.APPS_SCRIPT_API_URL || '').trim();
}

/**
 * Computes a stable SHA-256 hash strictly from the spreadsheet data tabs,
 * ignoring volatile metadata such as `lastUpdated` timestamps.
 */
function computeDataHash(json: Record<string, unknown>): string {
  const stableSnapshot = {
    hubs: json.hubs ?? json.HUB ?? [],
    nhapThang: json.nhapThang ?? json.NHAP_THANG ?? [],
    tongHop: json.tongHop ?? json.TONG_HOP ?? [],
    duAn: json.duAn ?? json.DU_AN ?? [],
    cauChuyen: json.cauChuyen ?? json.CAU_CHUYEN ?? [],
  };
  return crypto.createHash('sha256').update(JSON.stringify(stableSnapshot)).digest('hex');
}

function createEmptyProjectInfos(): Record<ProjectName, PopupContent> {
  return PROJECT_NAMES.reduce(
    (acc, name) => {
      acc[name] = {
        title: `${name} là gì?`,
        contentType: 'text',
        body: '',
      };
      return acc;
    },
    {} as Record<ProjectName, PopupContent>,
  );
}

export function parseAppsScriptJson(
  json: Record<string, unknown>,
  requestedMonth?: string,
  lastUpdatedIso = new Date().toISOString(),
  sourceUrl = getConfiguredSourceUrl(),
): DashboardPayload {
  const hubRows = (json.hubs ?? json.HUB ?? []) as Record<string, unknown>[];
  const nhapThangRows = (json.nhapThang ?? json.NHAP_THANG ?? []) as Record<string, unknown>[];
  const duAnRows = (json.duAn ?? json.DU_AN ?? []) as Record<string, unknown>[];
  const cauChuyenRows = (json.cauChuyen ?? json.CAU_CHUYEN ?? []) as Record<string, unknown>[];

  // 1. Parse DU_AN definitions strictly from Google Sheet (no hardcoded text, image, or video fallbacks)
  const projectInfos = createEmptyProjectInfos();
  for (const row of Array.isArray(duAnRows) ? duAnRows : []) {
    const codeOrName =
      getField(row, ['ma_du_an', 'Ma_Du_An']) || getField(row, ['Tên dự án', 'Ten_Du_An']);
    const pName = matchProjectCodeOrName(codeOrName);
    if (!pName) continue;

    const sheetProjectName = getField(row, ['Tên dự án', 'Ten_Du_An']) || pName;
    const rawBody = getField(row, ['Định nghĩa', 'Dinh nghia', 'Noi_Dung_Chi_Tiet']);
    const youtubeUrl = sanitizeMediaUrl(
      getField(row, ['Link YouTube', 'Youtube_URL', 'Youtube']),
    );
    const rawImageUrl = sanitizeMediaUrl(
      getField(row, ['Link ảnh', 'Link anh', 'Hinh_Anh']),
    );
    const imageUrl = rawImageUrl ? normalizeDriveImageUrl(rawImageUrl) : undefined;

    projectInfos[pName] = {
      title: `${sheetProjectName} là gì?`,
      contentType: youtubeUrl ? 'video' : 'text',
      body: rawBody,
      youtubeUrl,
      imageUrl,
    };
  }

  // 2. Collect available months in NHAP_THANG
  const monthsSet = new Set<string>();
  const normalizedNhapRows = (Array.isArray(nhapThangRows) ? nhapThangRows : []).map((row) => {
    const month = normalizeYearMonth(getField(row, ['Tháng', 'Thang', 'Month']));
    if (month) monthsSet.add(month);
    return { month, row };
  });

  const availableMonths = Array.from(monthsSet).sort((a, b) => b.localeCompare(a));
  const targetMonth =
    requestedMonth && availableMonths.includes(requestedMonth)
      ? requestedMonth
      : (availableMonths[0] ?? '');

  const nhapByHubId = new Map<string, Record<string, unknown>>();
  for (const item of normalizedNhapRows) {
    if (item.month !== targetMonth) continue;
    const hubId = getField(item.row, ['hub_id', 'Ma_Hub', 'ID']).toLowerCase();
    if (hubId) {
      nhapByHubId.set(hubId, item.row);
    }
  }

  // 3. Index approved CAU_CHUYEN rows strictly from Google Sheet (Hiện = Có)
  const exactStoryMap = new Map<string, Record<string, unknown>>();
  const evergreenStoryMap = new Map<string, Record<string, unknown>>();
  const storyCountByHub = new Map<string, number>();

  for (const row of Array.isArray(cauChuyenRows) ? cauChuyenRows : []) {
    const visibleRaw = getField(row, ['Hiện', 'Hien', 'Visible']);
    if (!isTruthyFlag(visibleRaw, false)) continue;

    const hubId = getField(row, ['hub_id', 'Ma_Hub']).toLowerCase();
    const pName = matchProjectCodeOrName(getField(row, ['ma_du_an', 'Ma_Du_An', 'Tên dự án']));
    const storyMonth = normalizeYearMonth(getField(row, ['Tháng', 'Thang']));
    if (!hubId || !pName) continue;

    if (storyMonth === targetMonth) {
      storyCountByHub.set(hubId, (storyCountByHub.get(hubId) ?? 0) + 1);
      exactStoryMap.set(`${hubId}|${pName}`, row);
    } else if (!storyMonth) {
      storyCountByHub.set(hubId, (storyCountByHub.get(hubId) ?? 0) + 1);
      evergreenStoryMap.set(`${hubId}|${pName}`, row);
    }
  }

  // 4. Build Hub list strictly from HUB tab (Hiện = Có)
  const hubs: HubData[] = (Array.isArray(hubRows) ? hubRows : [])
    .map((hubRow) => {
      const visibleRaw = getField(hubRow, ['Hiện', 'Hien', 'Visible']);
      if (!isTruthyFlag(visibleRaw, true)) return null;

      const id = getField(hubRow, ['hub_id', 'Ma_Hub', 'ID']);
      const name = getField(hubRow, ['Tên hub', 'Ten_Hub', 'Hub']);
      if (!id || !name) return null;

      const address = getField(hubRow, ['Địa chỉ', 'Dia_Chi', 'Address']);
      const provinceCol = getField(hubRow, ['Tỉnh/thành', 'Tinh_Thanh', 'Province']);
      const province = resolveHubProvince(address, provinceCol);

      const mRow = nhapByHubId.get(id.toLowerCase());
      const values = {
        solChildren: mRow ? getNumberField(mRow, ['SOL: Số thiếu nhi'], 0) : 0,
        solDiscipled: mRow ? getNumberField(mRow, ['SOL: Thiếu nhi được môn đồ hóa'], 0) : 0,
        qstkChildren: mRow ? getNumberField(mRow, ['QSTK: Số thiếu nhi'], 0) : 0,
        qstkSessions: mRow ? getNumberField(mRow, ['QSTK: Số buổi học'], 0) : 0,
        super5Kids: mRow ? getNumberField(mRow, ['Super5: Số ấu nhi'], 0) : 0,
        livelihoodHouseholds: mRow ? getNumberField(mRow, ['Sinh kế: Số hộ được hỗ trợ'], 0) : 0,
        chvVolunteers: mRow ? getNumberField(mRow, ['CHV: Số tình nguyện viên'], 0) : 0,
        chvBeneficiaries: mRow ? getNumberField(mRow, ['CHV: Số người thụ hưởng'], 0) : 0,
        chvBelievers: mRow ? getNumberField(mRow, ['CHV: Số người tin nhận Chúa'], 0) : 0,
      };

      const activeStatus: Record<ProjectName, boolean> = {
        'School of life': values.solChildren > 0 || values.solDiscipled > 0,
        'Quyển Sách Thần Kỳ': values.qstkChildren > 0 || values.qstkSessions > 0,
        Super5: values.super5Kids > 0,
        'Sinh kế': values.livelihoodHouseholds > 0,
        CHV: values.chvVolunteers > 0 || values.chvBeneficiaries > 0 || values.chvBelievers > 0,
      };

      const projects = {} as Record<ProjectName, HubProjectData>;
      let activeCount = 0;

      for (const pName of PROJECT_NAMES) {
        const isActive = activeStatus[pName];
        if (isActive) activeCount += 1;

        const storyRow =
          exactStoryMap.get(`${id.toLowerCase()}|${pName}`) ??
          evergreenStoryMap.get(`${id.toLowerCase()}|${pName}`);

        const storyYoutube = storyRow
          ? sanitizeMediaUrl(getField(storyRow, ['Link YouTube', 'Youtube_URL', 'Youtube']))
          : undefined;
        const storyRawImg = storyRow
          ? sanitizeMediaUrl(getField(storyRow, ['Link ảnh', 'Link anh', 'Hinh_Anh']))
          : undefined;
        const storyImage = storyRawImg ? normalizeDriveImageUrl(storyRawImg) : undefined;

        const testimony: PopupContent = storyRow
          ? {
              title: getField(storyRow, ['Tiêu đề', 'Tieu_De']) || `Câu chuyện lời chứng`,
              contentType: storyYoutube ? 'video' : 'text',
              body: getField(storyRow, ['Nội dung', 'Noi_Dung']),
              youtubeUrl: storyYoutube,
              imageUrl: storyImage,
            }
          : {
              title: `Câu chuyện lời chứng`,
              contentType: 'text',
              body: '',
            };

        projects[pName] = {
          name: pName,
          active: isActive,
          metrics: buildMetricsForProject(pName, values),
          testimony,
        };
      }

      const classFreqScore =
        values.qstkSessions >= 4
          ? 5
          : values.qstkSessions >= 3
            ? 4
            : values.qstkSessions >= 2
              ? 3
              : values.qstkSessions >= 1
                ? 2
                : 1;
      const storiesCount = storyCountByHub.get(id.toLowerCase()) ?? 0;
      const testimonyScore =
        storiesCount >= 3 ? 5 : storiesCount === 2 ? 4 : storiesCount === 1 ? 3 : 2;

      const health = computeHealthBreakdown({
        activeProjectsCount: activeCount,
        classFrequencyRaw: classFreqScore,
        testimonyFrequencyRaw: testimonyScore,
      });
      health.classFrequencyLabel =
        values.qstkSessions > 0
          ? `${values.qstkSessions} buổi/tháng (QSTK)`
          : 'Chưa có buổi học';
      health.testimonyFrequencyLabel =
        storiesCount > 0 ? `${storiesCount} câu chuyện đã duyệt` : 'Chưa có câu chuyện duyệt';

      return {
        id,
        name,
        province,
        address,
        totalBeneficiaries: computeTotalBeneficiaries(projects),
        month: targetMonth,
        health,
        projects,
      } satisfies HubData;
    })
    .filter((h): h is HubData => h !== null);

  if (hubs.length === 0) {
    throw new Error('Không có Hub nào đang bật Hiện = Có trong sheet HUB.');
  }

  return {
    hubs,
    projectInfos,
    month: targetMonth,
    availableMonths,
    lastUpdated: lastUpdatedIso,
    sourceUrl,
  };
}

export async function fetchRemoteDashboardData(requestedMonth?: string): Promise<{
  payload: DashboardPayload;
  hash: string;
}> {
  const activeSourceUrl = getConfiguredSourceUrl();
  const safeUrl = assertSafeAppsScriptUrl(activeSourceUrl);
  safeUrl.searchParams.set('_ts', String(Date.now()));

  const response = await fetch(safeUrl.toString(), {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      Pragma: 'no-cache',
    },
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(
      `API Google Apps Script trả về lỗi HTTP ${response.status}. Hãy kiểm tra quyền truy cập Web App là "Anyone (Bất kỳ ai)".`,
    );
  }

  const rawText = await response.text();
  const trimmed = rawText.trimStart();

  if (trimmed.startsWith('<!DOCTYPE') || trimmed.startsWith('<html')) {
    throw new Error(
      'Đường dẫn API đang trả về trang đăng nhập HTML thay vì JSON. Trong Apps Script -> Triển khai Web App, hãy chọn "Người có quyền truy cập: Bất kỳ ai (Anyone)".',
    );
  }

  const parsedJson = JSON.parse(rawText) as Record<string, unknown>;
  const hash = computeDataHash(parsedJson);
  const payload = parseAppsScriptJson(
    parsedJson,
    requestedMonth,
    new Date().toISOString(),
    activeSourceUrl,
  );

  return { payload, hash };
}
