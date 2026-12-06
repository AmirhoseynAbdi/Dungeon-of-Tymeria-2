import React, { useRef, useState } from 'react';
import {
  CustomBackgroundAsset,
  EnvironmentTheme,
  EnvironmentThemeId,
} from '../../types';
import { assetService } from '../../services/assetService';
import { createCustomBackgroundAsset } from '../../services/backgroundService';
import { readAndCompressBackgroundImage } from '../../utils/imageUpload';
import { Upload, Image as ImageIcon, Link2, Trash2, Check, RotateCcw } from 'lucide-react';

interface BackgroundPickerProps {
  environmentTheme?: EnvironmentThemeId;
  value: string;
  fallbackContext?: string;
  environmentThemes?: Record<EnvironmentThemeId, EnvironmentTheme>;
  customBackgrounds: CustomBackgroundAsset[];
  onChangeTheme: (themeId: EnvironmentThemeId) => void;
  onChangeCustomBackground: (newBackgroundRef: string) => void;
  onSaveCustomBackground: (asset: CustomBackgroundAsset) => void;
  onDeleteCustomBackground: (assetId: string) => void;
  compact?: boolean;
}

export const BackgroundPicker: React.FC<BackgroundPickerProps> = ({
  environmentTheme,
  value,
  fallbackContext = '',
  environmentThemes,
  customBackgrounds,
  onChangeTheme,
  onChangeCustomBackground,
  onSaveCustomBackground,
  onDeleteCustomBackground,
  compact = false,
}) => {
  const defaultThemes = assetService.getEnvironmentThemes();
  const themeLibrary = environmentThemes || defaultThemes;
  const rawValues = Object.values(themeLibrary) as EnvironmentTheme[];
  const themeList: EnvironmentTheme[] =
    rawValues.length > 0 ? rawValues : assetService.getEnvironmentThemeList();

  const resolved = assetService.resolveStageBackground(
    value,
    fallbackContext,
    customBackgrounds,
    environmentTheme,
    themeLibrary
  );
  const activeTheme = themeLibrary[resolved.themeId] || defaultThemes.forest;

  const [activeTab, setActiveTab] = useState<'THEMES' | 'CUSTOM'>(
    resolved.mode === 'custom' ? 'CUSTOM' : 'THEMES'
  );
  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setIsProcessing(true);

    try {
      const processed = await readAndCompressBackgroundImage(file);
      const asset = createCustomBackgroundAsset(
        customTitle.trim() || processed.suggestedName,
        processed.dataUrl
      );
      onSaveCustomBackground(asset);
      onChangeCustomBackground(asset.id);
      setCustomTitle('');
      setActiveTab('CUSTOM');
    } catch (err: any) {
      setUploadError(err?.message || 'Could not process image file.');
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setUploadError(null);
    const derivedName =
      customTitle.trim() ||
      trimmed.split('/').pop()?.split('?')[0] ||
      'Linked Background';
    const asset = createCustomBackgroundAsset(derivedName, trimmed);
    onSaveCustomBackground(asset);
    onChangeCustomBackground(asset.id);
    setUrlInput('');
    setCustomTitle('');
  };

  return (
    <div
      data-testid="background-picker"
      className="bg-[#0b0d0e] border border-white/10 rounded-xl p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-400">
          Environment &amp; Background
        </span>
        <span className="text-[10px] font-mono text-[#d9b664] truncate max-w-[175px]">
          {resolved.mode === 'custom'
            ? `Custom · ${resolved.label}`
            : `Theme · ${activeTheme.name}`}
        </span>
      </div>

      {/* Live 16:9 Stage Preview */}
      <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-white/12 bg-[#111316]">
        <img
          data-testid="background-picker-preview-img"
          src={resolved.imageUrl}
          alt={resolved.label}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(8,10,12,0.18) 0%, rgba(8,10,12,0.08) 55%, rgba(8,10,12,0.82) 100%)',
          }}
        />
        <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-serif font-semibold text-[#f3efe7] truncate drop-shadow">
              {resolved.mode === 'custom' ? resolved.label : activeTheme.label}
            </div>
            <div className="text-[10px] text-stone-300 truncate">
              {resolved.mode === 'custom'
                ? `Overrides ${activeTheme.name} theme standard`
                : `${activeTheme.name} standard image`}
            </div>
          </div>
          {resolved.mode === 'custom' ? (
            <button
              type="button"
              data-testid="bg-clear-custom"
              onClick={() => onChangeCustomBackground('')}
              className="flex items-center gap-1 px-2 py-1 rounded bg-black/75 hover:bg-black text-[10px] font-semibold text-[#d9b664] border border-[#d9b664]/40 shrink-0 transition-colors"
              title={`Clear custom background and use ${activeTheme.name} standard image`}
            >
              <RotateCcw size={10} />
              <span>Use Theme</span>
            </button>
          ) : (
            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-black/65 border border-white/15 text-stone-200 shrink-0">
              {activeTheme.name}
            </span>
          )}
        </div>
      </div>

      {/* Mode Switch: Environment Themes Library vs Custom Upload */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#111316] p-1 rounded-lg border border-white/8">
        <button
          type="button"
          data-testid="bg-tab-themes"
          onClick={() => setActiveTab('THEMES')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors ${
            activeTab === 'THEMES'
              ? 'bg-[#1e2229] text-[#f3efe7] border border-white/12'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <ImageIcon size={13} />
          <span>Themes ({themeList.length})</span>
        </button>
        <button
          type="button"
          data-testid="bg-tab-custom"
          onClick={() => setActiveTab('CUSTOM')}
          className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors ${
            activeTab === 'CUSTOM'
              ? 'bg-[#1e2229] text-[#f3efe7] border border-white/12'
              : 'text-stone-400 hover:text-stone-200'
          }`}
        >
          <Upload size={13} />
          <span>Custom ({customBackgrounds.length})</span>
        </button>
      </div>

      {/* TAB 1: PREDEFINED ENVIRONMENT THEMES LIBRARY */}
      {activeTab === 'THEMES' && (
        <div className="space-y-2">
          {resolved.mode === 'custom' && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#16191e] border border-[#d9b664]/30 text-[11px] text-stone-300">
              <span className="truncate">Custom image active</span>
              <button
                type="button"
                onClick={() => onChangeCustomBackground('')}
                className="text-[#d9b664] hover:underline font-semibold shrink-0"
              >
                Use Standard
              </button>
            </div>
          )}
          <div
            className={`grid ${
              compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
            } gap-2`}
          >
            {themeList.map(theme => {
              const isSelectedTheme = activeTheme.id === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-testid={`env-theme-${theme.id}`}
                  onClick={() => onChangeTheme(theme.id)}
                  className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
                    isSelectedTheme
                      ? 'border-[#d9b664] ring-1 ring-[#d9b664]/60'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="relative aspect-[16/10] w-full bg-[#111316]">
                    <img
                      src={theme.standardImage}
                      alt={theme.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    {isSelectedTheme && (
                      <div className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#d9b664] text-[#0b0d0e] flex items-center justify-center">
                        <Check size={11} strokeWidth={3} />
                      </div>
                    )}
                    <div className="absolute bottom-1.5 left-2 right-2">
                      <div className="text-[11px] font-semibold text-[#f3efe7] truncate">
                        {theme.name}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: OPTIONAL CUSTOM BACKGROUND OVERRIDE */}
      {activeTab === 'CUSTOM' && (
        <div className="space-y-2.5">
          {/* Optional Name Input */}
          <input
            type="text"
            value={customTitle}
            onChange={e => setCustomTitle(e.target.value)}
            placeholder="Custom background name (optional)"
            className="w-full bg-[#111316] border border-white/10 focus:border-[#d9b664] rounded-lg px-2.5 py-1.5 text-xs text-stone-200 placeholder:text-stone-500 outline-none"
          />

          {/* Primary File Upload Button */}
          <label
            data-testid="bg-upload-label"
            className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-lg bg-[#16191e] hover:bg-[#1e2229] border border-dashed border-white/20 hover:border-[#d9b664]/70 text-xs font-semibold text-[#f3efe7] cursor-pointer transition-colors"
          >
            <Upload size={14} className="text-[#d9b664]" />
            <span>{isProcessing ? 'Processing Image...' : 'Upload Image File'}</span>
            <input
              ref={fileInputRef}
              data-testid="bg-upload-input"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {/* Secondary URL Paste Option */}
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Link2
                size={12}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-500"
              />
              <input
                type="url"
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyUrl();
                  }
                }}
                placeholder="Or paste image URL..."
                className="w-full bg-[#111316] border border-white/10 focus:border-[#d9b664] rounded-lg pl-7 pr-2.5 py-1.5 text-xs text-stone-200 placeholder:text-stone-500 outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyUrl}
              disabled={!urlInput.trim()}
              className="px-3 py-1.5 rounded-lg bg-[#d9b664] hover:bg-[#e5c77e] disabled:opacity-40 text-[#0b0d0e] text-xs font-semibold transition-colors shrink-0"
            >
              Use URL
            </button>
          </div>

          {uploadError && (
            <div className="text-[11px] text-rose-400 bg-rose-950/40 border border-rose-500/30 rounded-lg px-2.5 py-1.5">
              {uploadError}
            </div>
          )}

          {/* Saved Custom Backgrounds Library */}
          {customBackgrounds.length > 0 ? (
            <div className="space-y-1.5 pt-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                Your Uploaded Backgrounds
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
                {customBackgrounds.map(asset => {
                  const isActive = value === asset.id || value === asset.dataUrl;
                  return (
                    <div
                      key={asset.id}
                      data-testid={`custom-bg-item-${asset.id}`}
                      onClick={() => onChangeCustomBackground(asset.id)}
                      className={`group relative rounded-lg overflow-hidden border cursor-pointer transition-all ${
                        isActive
                          ? 'border-[#d9b664] ring-1 ring-[#d9b664]/60'
                          : 'border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="relative aspect-[16/10] w-full bg-[#111316]">
                        <img
                          src={asset.dataUrl}
                          alt={asset.name}
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                        {isActive && (
                          <div className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full bg-[#d9b664] text-[#0b0d0e] flex items-center justify-center">
                            <Check size={11} strokeWidth={3} />
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            onDeleteCustomBackground(asset.id);
                          }}
                          title="Delete custom background"
                          className="absolute top-1.5 right-1.5 p-1 rounded bg-black/70 text-stone-300 hover:text-rose-400 transition-colors"
                        >
                          <Trash2 size={11} />
                        </button>
                        <div className="absolute bottom-1 left-2 right-2">
                          <div className="text-[11px] font-medium text-[#f3efe7] truncate">
                            {asset.name}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-stone-500 text-center py-2 border border-white/5 rounded-lg bg-[#111316]">
              No custom image set — location uses {activeTheme.name} theme standard.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
