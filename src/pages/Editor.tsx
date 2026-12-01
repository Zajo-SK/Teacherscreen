import { useEffect, useRef, useState } from 'react';
import { Check, CircleAlert, Cloud, Home, Loader2, Maximize, MessageSquarePlus, MoreHorizontal, Minimize, PanelRight, Settings, Share, X, ZoomIn, ZoomOut } from 'lucide-react';
import { Stage, backgroundStyle } from '@/components/Stage';
import { SettingsDialog } from '@/components/SettingsDialog';
import { t } from '@/i18n';
import { navigate } from '@/lib/router';
import { fullscreenSupported, toggleFullscreen, useFullscreen } from '@/lib/fullscreen';
import { useApp } from '@/store/useApp';
import { ZOOM_LEVELS } from '@/types';
import { ScreenRuntime } from '@/widgets/ScreenRuntime';
import { WidgetBar } from '@/editor/WidgetBar';
import { Inspector } from '@/editor/Inspector';
import { ExportDialog } from '@/editor/ExportDialog';
import { useEditorShortcuts } from '@/editor/useShortcuts';
import { CloudScreenButton } from '@/backend/CloudPanel';
import { FeedbackDialog } from '@/backend/FeedbackDialog';
import { isBackendConfigured } from '@/backend/client';
import { Tour, type TourStep } from '@/components/Tour';

const EDITOR_TOUR: TourStep[] = [
  { target: ['[data-tour=palette]'], title: 'tour.editor.palette.title', text: 'tour.editor.palette.text' },
  { target: ['[data-tour=stage]'], title: 'tour.editor.stage.title', text: 'tour.editor.stage.text' },
  { target: ['[data-tour=undo]'], title: 'tour.editor.undo.title', text: 'tour.editor.undo.text' },
  { target: ['[data-tour=screens]'], title: 'tour.editor.screens.title', text: 'tour.editor.screens.text' },
];

/** Veľkosť obsahu plochy: „−“ zmenší všetko (plocha má viac miesta), „+“ zväčší. */
function ZoomControl({ screenId, zoom }: { screenId: string; zoom: number }) {
  const setZoom = useApp((s) => s.setZoom);
  const i = Math.max(0, ZOOM_LEVELS.indexOf(zoom as (typeof ZOOM_LEVELS)[number]));
  const pct = Math.round(ZOOM_LEVELS[i]! * 100);
  return (
    <div className="flex items-center" role="group" aria-label={t('editor.zoom')} data-tip={t('editor.zoomTip')}>
      <button type="button" className="glass-btn" data-testid="zoom-out" aria-label={t('editor.zoomOut')} title={t('editor.zoomOut')} disabled={i >= ZOOM_LEVELS.length - 1} onClick={() => setZoom(screenId, ZOOM_LEVELS[i + 1]!)}>
        <ZoomOut size={20} aria-hidden />
      </button>
      <span className="w-12 text-center text-sm font-semibold tabular-nums" data-testid="zoom-value">
        {pct} %
      </span>
      <button type="button" className="glass-btn" data-testid="zoom-in" aria-label={t('editor.zoomIn')} title={t('editor.zoomIn')} disabled={i === 0} onClick={() => setZoom(screenId, ZOOM_LEVELS[i - 1]!)}>
        <ZoomIn size={20} aria-hidden />
      </button>
    </div>
  );
}

function SaveIndicator() {
  const status = useApp((s) => s.saveStatus);
  const storageKind = useApp((s) => s.storageKind);
  const map = {
    saved: { icon: <Check size={16} aria-hidden />, text: t('save.saved'), cls: '' },
    saving: { icon: <Loader2 size={16} className="animate-spin" aria-hidden />, text: t('save.saving'), cls: 'opacity-80' },
    unsaved: { icon: <Cloud size={16} aria-hidden />, text: t('save.unsaved'), cls: 'opacity-80' },
    error: { icon: <CircleAlert size={16} aria-hidden />, text: t('save.error'), cls: 'text-red-200' },
  } as const;
  const m = storageKind === 'memory' ? { icon: <CircleAlert size={16} aria-hidden />, text: t('save.unavailable'), cls: 'text-red-200' } : map[status];
  return (
    <span role="status" aria-live="polite" data-testid="save-status" data-status={status} className={`flex items-center gap-1 text-sm font-medium ${m.cls}`} title={m.text}>
      {m.icon}
      <span className="hidden md:inline">{storageKind === 'memory' ? t('save.error') : m.text}</span>
    </span>
  );
}

/** Nižšie menu „⋯“: zriedkavejšie akcie, aby horná lišta ostala prehľadná. */
function MoreMenu({ onExport, onSettings, onFeedback }: { onExport: () => void; onSettings: () => void; onFeedback: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const rightOpen = useApp((s) => s.inspectorOpen);
  const setRightOpen = useApp((s) => s.setInspectorOpen);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const item = 'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-black/10';
  return (
    <div ref={root} className="relative">
      <button type="button" className="glass-btn" data-testid="more-menu" aria-label={t('editor.moreMenu')} title={t('editor.moreMenu')} aria-expanded={open} onClick={() => setOpen(!open)}>
        <MoreHorizontal size={20} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="glass-strong absolute right-0 top-full z-50 mt-2 w-60 rounded-2xl p-1.5" data-testid="more-menu-panel">
          <button type="button" role="menuitem" className={item} data-testid="export-btn" onClick={() => { setOpen(false); onExport(); }}>
            <Share size={18} aria-hidden /> {t('common.export')}
          </button>
          <button type="button" role="menuitem" className={item} data-testid="inspector-toggle" data-tour="inspector-toggle" aria-pressed={rightOpen} onClick={() => { setOpen(false); setRightOpen(!rightOpen); }}>
            <PanelRight size={18} aria-hidden /> {t('editor.inspector')}
          </button>
          <button type="button" role="menuitem" className={item} data-testid="settings-btn" onClick={() => { setOpen(false); onSettings(); }}>
            <Settings size={18} aria-hidden /> {t('settings.title')}
          </button>
          {isBackendConfigured && (
            <button type="button" role="menuitem" className={item} data-testid="feedback-btn" onClick={() => { setOpen(false); onFeedback(); }}>
              <MessageSquarePlus size={18} aria-hidden /> {t('feedback.open')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Editor({ id }: { id: string }) {
  const screen = useApp((s) => s.screens[id]);
  const updateMeta = useApp((s) => s.updateScreenMeta);
  const markOpened = useApp((s) => s.markOpened);
  const select = useApp((s) => s.select);
  const fs = useFullscreen();
  const rightOpen = useApp((s) => s.inspectorOpen);
  const setRightOpen = useApp((s) => s.setInspectorOpen);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  // Na celej obrazovke sa ovládanie po chvíli nečinnosti skryje a vráti sa pohybom myši alebo dotykom.
  const [idle, setIdle] = useState(false);
  const idleTimer = useRef<number>(0);
  const exists = !!screen;

  useEditorShortcuts(id);

  useEffect(() => {
    if (exists) markOpened(id);
    select([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, exists]);

  useEffect(() => {
    if (!fs) {
      setIdle(false);
      return;
    }
    const poke = () => {
      setIdle(false);
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setIdle(true), 3500);
    };
    poke();
    window.addEventListener('pointermove', poke);
    window.addEventListener('pointerdown', poke);
    window.addEventListener('keydown', poke);
    return () => {
      window.clearTimeout(idleTimer.current);
      window.removeEventListener('pointermove', poke);
      window.removeEventListener('pointerdown', poke);
      window.removeEventListener('keydown', poke);
    };
  }, [fs]);

  if (!screen) {
    return (
      <main className="grid h-dvh place-items-center p-6 text-center">
        <div>
          <p className="mb-4 text-lg">{t('editor.notFound')}</p>
          <button type="button" className="btn btn-primary" onClick={() => navigate({ name: 'home' })}>
            {t('editor.toHome')}
          </button>
        </div>
      </main>
    );
  }

  const chromeHidden = fs && idle;
  const fade = `transition-opacity duration-300 ${chromeHidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`;

  return (
    <div className="relative h-dvh overflow-hidden bg-bg" style={backgroundStyle(screen.background)} data-testid="editor-root">
      <div className="absolute inset-0 flex">
        <main data-tour="stage" className="relative min-w-0 flex-1 overflow-hidden" aria-label={t('editor.canvasLabel')}>
          <div className="absolute inset-0">
            <Stage screenId={id} mode="edit" bleed />
          </div>

          {/* Vľavo hore: domov, názov obrazovky a stav ukladania. */}
          <header className={`glass absolute left-3 top-3 z-40 flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-3xl px-2 py-1.5 ${fade}`} data-testid="header-left">
            <button type="button" className="glass-btn" aria-label={t('editor.home')} title={t('editor.home')} onClick={() => navigate({ name: 'home' })}>
              <Home size={20} aria-hidden />
            </button>
            <input
              className="min-h-10 w-40 min-w-0 rounded-2xl border-0 bg-white/0 px-3 text-base font-semibold text-inherit outline-none placeholder:text-white/70 hover:bg-white/20 focus:bg-white/25 sm:w-56"
              aria-label={t('editor.screenName')}
              data-testid="screen-name"
              value={screen.name}
              maxLength={120}
              onChange={(e) => updateMeta(id, { name: e.target.value })}
            />
            <SaveIndicator />
          </header>

          {/* Vpravo hore: veľkosť obsahu, cloud, celá obrazovka a menu „⋯“. */}
          <div className={`glass absolute right-3 top-3 z-40 flex items-center gap-0.5 rounded-3xl px-2 py-1.5 ${fade}`} data-testid="header-right">
            <ZoomControl screenId={id} zoom={screen.zoom ?? 1} />
            <CloudScreenButton screenId={id} />
            {fullscreenSupported() && (
              <button type="button" className="glass-btn" data-testid="fullscreen-btn" aria-label={fs ? t('editor.exitFullscreen') : t('editor.fullscreen')} title={`${fs ? t('editor.exitFullscreen') : t('editor.fullscreen')} (F)`} onClick={() => void toggleFullscreen()}>
                {fs ? <Minimize size={20} aria-hidden /> : <Maximize size={20} aria-hidden />}
              </button>
            )}
            <MoreMenu onExport={() => setExportOpen(true)} onSettings={() => setSettingsOpen(true)} onFeedback={() => setFeedbackOpen(true)} />
          </div>

          {/* Dole: jeden sklenený dock (widgety, pozadie, obrazovky, späť/znova). */}
          <div className={`pointer-events-none absolute inset-x-0 bottom-3 z-30 flex justify-center px-3 ${fade}`}>
            <WidgetBar screenId={id} />
          </div>
        </main>

        {/* Panel vlastností: na veľkej obrazovke vedľa tabule (tabuľu zmenší), na užšej ju prekrýva. */}
        {rightOpen && (
          <aside className="glass-strong panel-glass relative z-30 w-80 max-w-[calc(100%-1.5rem)] flex-none overflow-auto rounded-3xl max-xl:absolute max-xl:bottom-24 max-xl:right-3 max-xl:top-20 xl:m-3 xl:ml-0" data-testid="inspector">
            <button type="button" className="glass-btn !absolute right-2 top-2 z-10 !text-[var(--text)]" data-testid="inspector-close" aria-label={t('editor.inspectorClose')} data-tip={t('editor.inspectorClose')} onClick={() => setRightOpen(false)}>
              <X size={20} aria-hidden />
            </button>
            <ScreenRuntime screenId={id} scale={1}>
              <Inspector screenId={id} />
            </ScreenRuntime>
          </aside>
        )}
      </div>
      <Tour id="editor" steps={EDITOR_TOUR} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <FeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      <ExportDialog screenId={id} open={exportOpen} onClose={() => setExportOpen(false)} />
    </div>
  );
}
