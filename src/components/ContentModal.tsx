import React, { useEffect, useState } from 'react';
import { X, Video, ImageIcon } from 'lucide-react';
import { extractYoutubeEmbedUrl, type PopupContent } from '../shared/hubTypes';

interface ContentModalProps {
  open: boolean;
  content: PopupContent | null;
  subtitle: string;
  onClose: () => void;
}

export const ContentModal: React.FC<ContentModalProps> = ({
  open,
  content,
  subtitle,
  onClose,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [content]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !content) return null;

  const embedUrl =
    content.contentType === 'video'
      ? extractYoutubeEmbedUrl(content.youtubeUrl)
      : null;

  const paragraphs = content.body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="popup-modal-title"
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto hub-scrollbar bg-[#1B1D22] border border-white/15 rounded-2xl shadow-2xl animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-white/10">
          <div>
            <div className="text-xs font-medium text-[#60A5FA] mb-1">
              {subtitle}
            </div>
            <h3
              id="popup-modal-title"
              className="text-xl sm:text-2xl font-bold text-white leading-snug"
            >
              {content.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng pop-up"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {content.contentType === 'video' && embedUrl ? (
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-black border border-white/10">
              <iframe
                src={embedUrl}
                title={content.title}
                className="w-full h-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : content.contentType === 'video' && content.youtubeUrl ? (
            <div className="p-4 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3 text-sm text-slate-300">
              <Video className="w-5 h-5 text-[#60A5FA] shrink-0" />
              <div>
                <p className="font-semibold text-white">Liên kết video:</p>
                <p className="text-xs text-slate-400 break-all mt-0.5">
                  {content.youtubeUrl}
                </p>
              </div>
            </div>
          ) : content.imageUrl ? (
            <div className="w-full aspect-video rounded-xl overflow-hidden bg-[#121316] border border-white/10">
              {!imgError ? (
                <img
                  src={content.imageUrl}
                  alt={content.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400 bg-gradient-to-br from-[#1E293B] to-[#0F172A]">
                  <ImageIcon className="w-8 h-8 opacity-60" />
                  <span className="text-xs">{content.title}</span>
                </div>
              )}
            </div>
          ) : null}

          <div className="space-y-3.5 text-[15px] leading-relaxed text-slate-200">
            {paragraphs.length > 0 ? (
              paragraphs.map((para, i) => <p key={i}>{para}</p>)
            ) : !content.youtubeUrl && !content.imageUrl ? (
              <p className="text-slate-400 text-sm italic">
                Chưa có nội dung
              </p>
            ) : null}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#2079E4] hover:bg-[#1b68c7] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
