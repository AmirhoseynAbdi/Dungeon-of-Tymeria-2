import React from 'react';
import { ItemDefinition, LoreFont } from '../types';
import { assetService } from '../services/assetService';
import { audioService } from '../services/audioService';
import { BookOpen, Feather, ScrollText, X } from 'lucide-react';

interface LoreModalProps {
  item: ItemDefinition | null;
  onClose: () => void;
}

export const LORE_FONT_META: Record<
  LoreFont,
  {
    label: string;
    badge: string;
    className: string;
  }
> = {
  serif: {
    label: 'Chronicle Serif',
    badge: 'Illuminated Codex',
    className: 'font-serif text-[15px] sm:text-base leading-relaxed text-[#f3efe7]',
  },
  handwritten: {
    label: 'Handwritten Script',
    badge: 'Field Notebook',
    className: 'font-handwritten text-xl sm:text-2xl leading-relaxed text-[#f5e7c6]',
  },
  runic: {
    label: 'Ancient Inscription',
    badge: 'Runic Tablet',
    className: 'font-runic text-sm sm:text-[15px] tracking-wider leading-loose text-[#e9d5ff]',
  },
  mono: {
    label: 'Scribe Ledger',
    badge: 'Archival Ledger',
    className: 'font-mono text-xs sm:text-sm leading-relaxed text-stone-200',
  },
};

export const LoreModal: React.FC<LoreModalProps> = ({ item, onClose }) => {
  if (!item) return null;

  const resolvedFont: LoreFont = item.loreFont || 'serif';
  const fontMeta = LORE_FONT_META[resolvedFont] || LORE_FONT_META.serif;
  const resolvedDrawingUrl = assetService.getLoreImageUrl(item.loreImage);
  const bodyText = (item.loreText && item.loreText.trim()) || item.description || '';
  const paragraphs = bodyText.split(/\n\s*\n/);

  return (
    <div
      data-testid="lore-modal"
      onClick={() => {
        audioService.playUiSound('click');
        onClose();
      }}
      className="fixed inset-0 z-[220] flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-[#141210] rounded-2xl shadow-2xl border border-[#d9b664]/40 flex flex-col max-h-[86vh] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#d9b664]/25 bg-gradient-to-r from-[#1c1813] via-[#221c15] to-[#171411] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0b0d0e] border border-[#d9b664]/35 flex items-center justify-center shrink-0 shadow-inner">
              <img
                src={assetService.getItemUrl(item.icon)}
                alt={item.name}
                className="w-8 h-8 object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  data-testid="lore-modal-title"
                  className="text-base sm:text-lg font-serif font-bold text-[#f3efe7] truncate"
                >
                  {item.name}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider bg-[#d9b664]/15 text-[#d9b664] border border-[#d9b664]/30">
                  <Feather size={11} />
                  {fontMeta.badge}
                </span>
              </div>
              <p className="text-xs text-stone-400 truncate mt-0.5">{item.description}</p>
            </div>
          </div>

          <button
            type="button"
            data-testid="lore-modal-close"
            onClick={() => {
              audioService.playUiSound('click');
              onClose();
            }}
            aria-label="Close Lore Entry"
            className="p-2 text-stone-400 hover:text-white bg-[#0b0d0e] border border-white/10 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Manuscript / Drawing Body */}
        <div
          data-testid="lore-modal-scroll-container"
          className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5 bg-gradient-to-b from-[#17130f] via-[#12100d] to-[#0d0b09]"
        >
          {/* Optional Attached Drawing / Photo */}
          {resolvedDrawingUrl && (
            <figure
              data-testid="lore-modal-image-frame"
              className="rounded-xl overflow-hidden border border-[#d9b664]/30 bg-[#0b0d0e] shadow-lg"
            >
              <div className="max-h-64 sm:max-h-72 w-full flex items-center justify-center bg-[#0c0a08] overflow-hidden">
                <img
                  data-testid="lore-modal-image"
                  src={resolvedDrawingUrl}
                  alt={`${item.name} illustration`}
                  className="w-full h-full max-h-64 sm:max-h-72 object-contain"
                />
              </div>
              <figcaption className="px-3.5 py-2 text-[11px] font-mono text-stone-400 border-t border-white/8 flex items-center justify-between bg-[#12100e]">
                <span className="flex items-center gap-1.5 text-[#d9b664]/90">
                  <BookOpen size={12} /> Attached Illustration / Sketch
                </span>
                <span className="uppercase tracking-wider text-[10px] text-stone-500">
                  {fontMeta.label}
                </span>
              </figcaption>
            </figure>
          )}

          {/* Scrollable Text Passage */}
          {bodyText && (
            <div
              data-testid="lore-modal-text"
              data-lore-font={resolvedFont}
              className={`rounded-xl border border-[#d9b664]/20 bg-[#1a1510]/90 p-5 sm:p-6 shadow-inner space-y-4 ${fontMeta.className}`}
            >
              {paragraphs.map((para, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {para}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#d9b664]/20 bg-[#141210] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-stone-400 font-mono">
            <ScrollText size={13} className="text-[#d9b664]" />
            <span>Font: {fontMeta.label}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              audioService.playUiSound('click');
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider bg-[#d9b664] hover:bg-[#e5c67a] text-[#0b0d0e] transition-colors cursor-pointer"
          >
            Close Notebook
          </button>
        </div>
      </div>
    </div>
  );
};
