import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { VietnamMap } from './components/VietnamMap';
import { HubDetailsPanel } from './components/HubDetailsPanel';
import { ContentModal } from './components/ContentModal';
import { EXCEL_POLL_INTERVAL_MS } from './config/excelSource';
import {
  PROJECT_NAMES,
  type DashboardPayload,
  type PopupContent,
  type ProjectName,
} from './shared/hubTypes';

export default function App() {
  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedHubId, setSelectedHubId] = useState<string>('');
  const [selectedProject, setSelectedProject] = useState<ProjectName>('School of life');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const selectedMonthRef = React.useRef<string>('');
  selectedMonthRef.current = selectedMonth;
  const lastDataHashRef = React.useRef<string>('');

  const [popupState, setPopupState] = useState<{
    open: boolean;
    content: PopupContent | null;
    subtitle: string;
  }>({
    open: false,
    content: null,
    subtitle: '',
  });

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  }, []);

  const fetchHubs = useCallback(
    async (
      mode: 'initial' | 'manual' | 'auto' | 'poll' = 'initial',
      monthOverride?: string,
    ) => {
      if (mode === 'manual') setRefreshing(true);
      try {
        const targetMonth = monthOverride !== undefined ? monthOverride : selectedMonthRef.current;
        const query = targetMonth ? `?month=${encodeURIComponent(targetMonth)}` : '';
        const res = await fetch(`/api/hubs${query}`, { cache: 'no-store' });

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          const text = await res.text();
          throw new Error(
            res.status === 404
              ? 'Không tìm thấy endpoint /api/hubs trên máy chủ (HTTP 404).'
              : `Máy chủ trả về phản hồi không hợp lệ (HTTP ${res.status}): ${text.slice(0, 120)}`,
          );
        }

        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || 'Không thể tải dữ liệu từ API Google Apps Script.');
        }

        const parsed = json as DashboardPayload;
        const nextHash = parsed.dataHash || '';
        const prevHash = lastDataHashRef.current;

        if (mode === 'poll') {
          // Only update UI & show toast when Google Sheet data actually changes
          if (!nextHash || nextHash === prevHash) {
            return;
          }
          lastDataHashRef.current = nextHash;
          setPayload(parsed);
          if (parsed.month && (!targetMonth || targetMonth !== parsed.month)) {
            selectedMonthRef.current = parsed.month;
            setSelectedMonth(parsed.month);
          }
          setError(null);
          showToast('success', 'Đã cập nhật dữ liệu.');
          return;
        }

        if (nextHash) {
          lastDataHashRef.current = nextHash;
        }
        setPayload(parsed);
        if (parsed.month && (!targetMonth || targetMonth !== parsed.month)) {
          selectedMonthRef.current = parsed.month;
          setSelectedMonth(parsed.month);
        }
        setError(null);
        if (mode === 'manual' && monthOverride === undefined) {
          showToast('success', 'Đã cập nhật dữ liệu.');
        }
      } catch (err) {
        if (mode === 'poll') {
          // Ignore transient network errors during background poll
          return;
        }
        const msg = err instanceof Error ? err.message : 'Lỗi kết nối máy chủ.';
        if (mode === 'initial') {
          setError(msg);
        } else {
          showToast('error', msg);
        }
      } finally {
        if (mode === 'initial') setLoading(false);
        if (mode === 'manual') setRefreshing(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    fetchHubs('initial');

    let pollTimer: number | undefined;
    let sseConnected = false;

    const startPolling = () => {
      if (pollTimer !== undefined) return;
      pollTimer = window.setInterval(() => {
        fetchHubs('poll');
      }, EXCEL_POLL_INTERVAL_MS);
    };

    const stopPolling = () => {
      if (pollTimer !== undefined) {
        window.clearInterval(pollTimer);
        pollTimer = undefined;
      }
    };

    const evtSource = new EventSource('/api/hubs/events');

    evtSource.addEventListener('connected', () => {
      sseConnected = true;
      stopPolling();
    });

    evtSource.addEventListener('data-updated', () => {
      fetchHubs('auto');
      showToast('success', 'Đã cập nhật dữ liệu.');
    });

    evtSource.onerror = () => {
      // On serverless hosts (e.g. Vercel), /api/hubs/events is unavailable.
      // Close EventSource to avoid repeated 404 console errors and fall back to hash-checked polling.
      if (!sseConnected) {
        evtSource.close();
        startPolling();
      }
    };

    return () => {
      evtSource.close();
      stopPolling();
    };
  }, [fetchHubs, showToast]);

  const selectedHub = useMemo(() => {
    if (!payload || payload.hubs.length === 0) return null;
    return (
      (selectedHubId ? payload.hubs.find((h) => h.id === selectedHubId) : undefined) ??
      payload.hubs[0]
    );
  }, [payload, selectedHubId]);

  useEffect(() => {
    if (!selectedHub) return;
    if (!selectedHub.projects[selectedProject]?.active) {
      const firstActive = PROJECT_NAMES.find((p) => selectedHub.projects[p]?.active);
      if (firstActive) {
        setSelectedProject(firstActive);
      }
    }
  }, [selectedHub, selectedProject]);

  return (
    <div className="min-h-screen w-full dot-grid-canvas text-white flex flex-col relative overflow-x-hidden">
      {/* Subtle Top Sync Bar */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 pt-4 sm:pt-5 flex flex-wrap items-center justify-end gap-2.5 relative z-20">
        {payload && (
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-400 mr-auto sm:mr-2">
            <Calendar className="w-3.5 h-3.5 text-[#2079E4]" />
            <span>Dữ liệu tháng</span>
            {payload.availableMonths && payload.availableMonths.length > 1 ? (
              <select
                value={selectedMonth || payload.month}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedMonth(next);
                  fetchHubs('manual', next);
                }}
                aria-label="Chọn tháng dữ liệu"
                className="bg-white/[0.06] hover:bg-white/[0.1] border border-white/15 rounded-md px-2 py-0.5 text-xs font-semibold text-white cursor-pointer focus:outline-none focus:border-[#2079E4]"
              >
                {payload.availableMonths.map((m) => (
                  <option key={m} value={m} className="bg-[#1B1D22] text-white">
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold text-slate-200">{payload.month}</span>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => fetchHubs('manual')}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>{refreshing ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
        </button>
      </div>

      {/* Main 2-Column Dashboard Viewport: Map z-0, Details z-10 (allows Trường Sa under right panel) */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 py-4 lg:py-6 flex items-center">
        {loading ? (
          <div className="w-full grid grid-cols-1 lg:grid-cols-[25%_1fr] gap-8 lg:gap-10 items-center">
            <div className="w-full h-[540px] rounded-2xl bg-white/[0.03] animate-pulse" />
            <div className="space-y-6">
              <div className="h-12 w-3/4 rounded-xl bg-white/[0.05] animate-pulse" />
              <div className="h-5 w-1/2 rounded-lg bg-white/[0.04] animate-pulse" />
              <div className="h-24 w-full rounded-xl bg-white/[0.04] animate-pulse" />
              <div className="h-44 w-full rounded-2xl bg-white/[0.04] animate-pulse" />
            </div>
          </div>
        ) : error || !payload || !selectedHub ? (
          <div className="w-full max-w-lg mx-auto bg-[#1E1F23] border border-red-500/30 rounded-2xl p-6 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-red-400 mx-auto" />
            <h2 className="text-lg font-bold text-white">Không thể tải dữ liệu Hub</h2>
            <p className="text-sm text-slate-300">{error || 'Chưa có dữ liệu.'}</p>
            <button
              type="button"
              onClick={() => fetchHubs('initial')}
              className="px-4 py-2 rounded-xl bg-[#2079E4] text-sm font-semibold text-white cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 lg:grid-cols-[44%_1fr] gap-8 lg:gap-8 xl:gap-12 items-center">
            {/* Left Column (z-0): Enlarged Vietnam Map + SỐ LƯỢNG HUB card */}
            <div className="w-full flex justify-center relative z-0">
              <VietnamMap
                hubs={payload.hubs}
                selectedHubId={selectedHub.id}
                onSelectHub={(hubId) => setSelectedHubId(hubId)}
              />
            </div>

            {/* Right Column (z-10): Hub Header, Beneficiaries, Health, Active Projects & Metrics */}
            <div className="w-full relative z-10">
              <HubDetailsPanel
                hubs={payload.hubs}
                selectedHub={selectedHub}
                selectedProject={selectedProject}
                projectInfos={payload.projectInfos}
                onSelectHub={(hubId) => setSelectedHubId(hubId)}
                onSelectProject={(project) => setSelectedProject(project)}
                onOpenPopup={(content, subtitle) =>
                  setPopupState({ open: true, content, subtitle })
                }
              />
            </div>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl border text-sm font-medium animate-modal-enter ${
            toast.type === 'success'
              ? 'bg-[#14291E] border-[#18E86C]/40 text-[#86EFAC]'
              : 'bg-[#2B1618] border-red-500/40 text-red-200'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Pop-up Modal for Project Info & Testimonies */}
      <ContentModal
        open={popupState.open}
        content={popupState.content}
        subtitle={popupState.subtitle}
        onClose={() => setPopupState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
}
