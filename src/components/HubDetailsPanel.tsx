import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Info, MapPin, PlayCircle, FileText } from 'lucide-react';
import {
  HEALTH_LEVELS,
  PROJECT_NAMES,
  type HealthLevel,
  type HubData,
  type PopupContent,
  type ProjectName,
} from '../shared/hubTypes';

interface HubDetailsPanelProps {
  hubs: HubData[];
  selectedHub: HubData;
  selectedProject: ProjectName;
  projectInfos: Record<ProjectName, PopupContent>;
  onSelectHub: (hubId: string) => void;
  onSelectProject: (project: ProjectName) => void;
  onOpenPopup: (content: PopupContent, subtitle: string) => void;
}

function healthTextColor(level: HealthLevel): string {
  switch (level) {
    case 'Yếu':
      return 'text-[#F87171]';
    case 'Hơi yếu':
      return 'text-[#FB923C]';
    case 'Trung bình':
      return 'text-[#FACC15]';
    case 'Khá':
      return 'text-[#4ADE80]';
    case 'Tốt':
      return 'text-[#2079E4]';
    case 'Rất tốt':
      return 'text-[#18E86C]';
  }
}

export const HubDetailsPanel: React.FC<HubDetailsPanelProps> = ({
  hubs,
  selectedHub,
  selectedProject,
  projectInfos,
  onSelectHub,
  onSelectProject,
  onOpenPopup,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [healthDetailsOpen, setHealthDetailsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const healthRef = useRef<HTMLDivElement>(null);

  const sortedHubs = useMemo(
    () => [...hubs].sort((a, b) => a.name.localeCompare(b.name, 'vi')),
    [hubs],
  );

  // Only show projects that are currently active in this hub
  const activeProjects = useMemo(
    () => PROJECT_NAMES.filter((name) => selectedHub.projects[name]?.active),
    [selectedHub],
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
      if (healthRef.current && !healthRef.current.contains(e.target as Node)) {
        setHealthDetailsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setHealthDetailsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const displayedProject = activeProjects.includes(selectedProject)
    ? selectedProject
    : activeProjects[0];

  const currentProjectData = displayedProject
    ? selectedHub.projects[displayedProject]
    : undefined;
  const currentProjectInfo = displayedProject
    ? projectInfos[displayedProject]
    : undefined;

  return (
    <div key={selectedHub.id} className="w-full flex flex-col">
      {/* Line 1: Hub Title + Dropdown Trigger */}
      <div
        ref={dropdownRef}
        className="relative animate-line-reveal z-30"
        style={{ animationDelay: '0ms' }}
      >
        <button
          type="button"
          onClick={() => setDropdownOpen((prev) => !prev)}
          aria-expanded={dropdownOpen}
          aria-haspopup="listbox"
          className="group inline-flex items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2079E4] rounded-lg cursor-pointer"
        >
          <h1 className="text-[28px] sm:text-[38px] xl:text-[44px] font-extrabold tracking-tight text-white uppercase leading-[1.1]">
            HUB {selectedHub.name}
          </h1>
          <ChevronDown
            className={`w-6 h-6 sm:w-7 sm:h-7 text-white/90 transition-transform duration-200 shrink-0 ${
              dropdownOpen ? 'rotate-180' : 'group-hover:translate-y-0.5'
            }`}
            strokeWidth={2.5}
          />
        </button>

        {dropdownOpen && (
          <div
            role="listbox"
            aria-label="Danh sách Hub"
            className="absolute right-0 sm:left-auto sm:right-4 top-full mt-2 w-[260px] sm:w-[270px] max-h-[380px] overflow-y-auto hub-scrollbar bg-white rounded-2xl shadow-[0_24px_48px_rgba(0,0,0,0.55)] py-2.5 px-1.5 border border-slate-200/80 z-50 animate-modal-enter"
          >
            {sortedHubs.map((hub) => {
              const isSelected = hub.id === selectedHub.id;
              return (
                <button
                  key={hub.id}
                  role="option"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => {
                    onSelectHub(hub.id);
                    setDropdownOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 rounded-xl text-[15px] transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-[#2079E4]/10 text-[#0F4C81] font-bold'
                      : 'text-[#1E3A5F] font-medium hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate">{hub.name}</span>
                  <span className="text-[11px] text-slate-400 font-normal shrink-0">
                    {hub.province}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Line 2: Address */}
      <div
        className="flex items-start sm:items-center gap-2 mt-2.5 text-sm sm:text-[15px] text-white/90 animate-line-reveal"
        style={{ animationDelay: '65ms' }}
      >
        <MapPin
          className="w-4 h-4 text-white shrink-0 mt-0.5 sm:mt-0"
          fill="currentColor"
          stroke="#121316"
        />
        <span>{selectedHub.address}</span>
      </div>

      {/* Line 3: Total Beneficiaries & Hub Health */}
      <div
        className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 sm:gap-8 animate-line-reveal relative z-20"
        style={{ animationDelay: '130ms' }}
      >
        {/* Total Beneficiaries */}
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="text-base sm:text-[17px] font-bold text-white leading-snug">
            Tổng số người
            <br />
            thụ hưởng:
          </div>
          <div className="text-[48px] sm:text-[56px] xl:text-[62px] font-extrabold text-[#2079E4] leading-none tabular-nums tracking-tight">
            {selectedHub.totalBeneficiaries.toLocaleString('vi-VN')}
          </div>
        </div>

        {/* Health Score */}
        <div ref={healthRef} className="relative flex items-center gap-4 sm:gap-5">
          <div className="text-base sm:text-[17px] font-bold text-white leading-snug">
            Sức khỏe
            <br />
            của hub:
          </div>

          <div className="flex flex-col items-center min-w-[175px] sm:min-w-[195px]">
            <button
              type="button"
              onClick={() => setHealthDetailsOpen((prev) => !prev)}
              className="group flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2079E4] rounded-md px-1"
              title="Nhấn để xem chi tiết tiêu chí đánh giá sức khỏe hub"
            >
              <span
                className={`text-[30px] sm:text-[36px] font-extrabold leading-none ${healthTextColor(
                  selectedHub.health.level,
                )}`}
              >
                {selectedHub.health.level}
              </span>
              <Info className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-colors" />
            </button>

            <button
              type="button"
              onClick={() => setHealthDetailsOpen((prev) => !prev)}
              aria-label={`Mức sức khỏe ${selectedHub.health.level} (${selectedHub.health.totalScore}/100 điểm)`}
              className="relative w-full h-2.5 mt-3 rounded-full cursor-pointer focus:outline-none"
              style={{
                background:
                  'linear-gradient(90deg, #F28B7D 0%, #F4E06D 48%, #77E58E 100%)',
              }}
            >
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white border-[2.5px] border-[#E04338] shadow-md transition-all duration-300"
                style={{ left: `${selectedHub.health.barPercent}%` }}
              />
            </button>
          </div>

          {healthDetailsOpen && (
            <div className="absolute right-0 top-full mt-3 w-[310px] sm:w-[340px] bg-[#1C1E24] border border-white/15 rounded-2xl p-4 shadow-2xl z-40 animate-modal-enter">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3">
                <span className="text-sm font-bold text-white">
                  Tiêu chí đánh giá sức khỏe Hub
                </span>
                <span className="text-xs font-mono-tabular font-bold text-[#2079E4]">
                  {selectedHub.health.totalScore}/100 điểm
                </span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">Số dự án đang chạy</span>
                  <span className="font-semibold text-white tabular-nums">
                    {selectedHub.health.activeProjectsCount}/5 dự án
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">Tần suất lớp học</span>
                  <span className="font-semibold text-white tabular-nums">
                    {selectedHub.health.classFrequencyLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300">Tần suất câu chuyện lời chứng</span>
                  <span className="font-semibold text-white tabular-nums">
                    {selectedHub.health.testimonyFrequencyLabel}
                  </span>
                </div>
              </div>

              <div className="mt-3.5 pt-3 border-t border-white/10">
                <div className="text-[11px] text-slate-400 mb-1.5">
                  Thang đánh giá 6 mức (cập nhật hàng tháng):
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {HEALTH_LEVELS.map((lvl) => (
                    <div
                      key={lvl}
                      className={`px-2 py-1 rounded text-center border ${
                        lvl === selectedHub.health.level
                          ? 'bg-[#2079E4]/25 border-[#2079E4] text-white font-bold'
                          : 'bg-white/5 border-white/5 text-slate-400'
                      }`}
                    >
                      {lvl}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Line 4: Hairline Horizontal Divider */}
      <hr
        className="border-0 border-t border-white/30 my-7 sm:my-8 animate-line-reveal"
        style={{ animationDelay: '195ms' }}
      />

      {/* Line 5: Active Projects Only */}
      <div className="animate-line-reveal" style={{ animationDelay: '260ms' }}>
        <h2 className="text-lg sm:text-[21px] font-bold text-white mb-4">
          Thông tin các dự án:
        </h2>

        {activeProjects.length === 0 ? (
          <div className="text-sm text-slate-400 py-2">
            Hiện chưa có dự án nào đang hoạt động tại hub này.
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 sm:gap-4 lg:gap-6">
            {activeProjects.map((projectName) => {
              const isSelected = displayedProject === projectName;
              return (
                <button
                  key={projectName}
                  type="button"
                  onClick={() => onSelectProject(projectName)}
                  aria-pressed={isSelected}
                  className={`px-4 py-2 rounded-xl text-sm sm:text-[15px] font-bold transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2079E4] ${
                    isSelected
                      ? 'bg-[#2079E4] text-white shadow-[0_6px_18px_rgba(32,121,228,0.4)]'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  {projectName}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Line 6: Project Detail Card (1, 2, or 3 metric boxes depending on project) */}
      {displayedProject && currentProjectData && currentProjectInfo && (
        <div
          key={`${selectedHub.id}-${displayedProject}`}
          className="mt-6 bg-[#1E1F23] rounded-2xl p-6 sm:p-8 lg:px-10 lg:py-8 border border-white/[0.06] animate-line-reveal"
          style={{ animationDelay: '325ms' }}
        >
          <div className="grid grid-cols-1 md:grid-cols-[1fr_1px_1.15fr] gap-7 md:gap-8 items-center">
            {/* Left Side: Clickable Pop-up Links */}
            <div className="flex flex-col justify-center gap-6 sm:gap-8">
              <button
                type="button"
                onClick={() =>
                  onOpenPopup(
                    currentProjectInfo,
                    `${displayedProject} · Thông tin dự án`,
                  )
                }
                className="group flex items-center gap-2.5 text-left text-[15px] sm:text-base font-bold text-white hover:text-[#60A5FA] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2079E4] rounded-lg py-1"
              >
                <span>{currentProjectInfo.title}</span>
                {currentProjectInfo.contentType === 'video' ? (
                  <PlayCircle className="w-4 h-4 text-[#60A5FA] opacity-80 group-hover:opacity-100 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-slate-400 opacity-75 group-hover:text-[#60A5FA] group-hover:opacity-100 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  onOpenPopup(
                    currentProjectData.testimony,
                    `Hub ${selectedHub.name} · ${displayedProject}`,
                  )
                }
                className="group flex items-center gap-2.5 text-left text-[15px] sm:text-base font-bold text-white hover:text-[#60A5FA] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2079E4] rounded-lg py-1"
              >
                <span>Câu chuyện lời chứng</span>
                {currentProjectData.testimony.contentType === 'video' ? (
                  <PlayCircle className="w-4 h-4 text-[#60A5FA] opacity-80 group-hover:opacity-100 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-slate-400 opacity-75 group-hover:text-[#60A5FA] group-hover:opacity-100 shrink-0" />
                )}
              </button>
            </div>

            {/* Center Vertical Divider */}
            <div className="hidden md:block w-px self-stretch min-h-[112px] bg-white/25 mx-auto" />
            <div className="block md:hidden h-px w-full bg-white/15" />

            {/* Right Side: Dynamic 1..3 Glossy Blue Metric Boxes */}
            <div className="flex flex-col gap-4">
              {currentProjectData.metrics.map((metric, idx) => (
                <div
                  key={`${metric.label}-${idx}`}
                  className="flex items-center justify-between md:justify-end gap-4 sm:gap-5 animate-line-reveal"
                  style={{ animationDelay: `${390 + idx * 70}ms` }}
                >
                  <span className="text-sm sm:text-[15px] font-medium text-white/90 text-left md:text-right leading-snug max-w-[180px]">
                    {metric.label}
                  </span>
                  <div
                    className="w-[106px] sm:w-[116px] h-[52px] sm:h-[56px] rounded-xl flex items-center justify-center shrink-0 shadow-[0_10px_22px_rgba(16,86,184,0.35)] border border-white/10"
                    style={{
                      background:
                        'linear-gradient(180deg, #1F74E4 0%, #0E4DA6 100%)',
                    }}
                  >
                    <span className="text-2xl sm:text-[28px] font-extrabold text-white tabular-nums leading-none">
                      {metric.value.toLocaleString('vi-VN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
