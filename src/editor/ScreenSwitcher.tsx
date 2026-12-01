import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { t } from '@/i18n';
import { navigate } from '@/lib/router';
import { useApp, screensInDeck } from '@/store/useApp';
import { Filmstrip } from './Filmstrip';

/** Malý prepínač plôch vľavo dole; po kliknutí na číslo sa otvorí prehľad plôch (s presúvaním poradia). */
export function ScreenSwitcher({ screenId }: { screenId: string }) {
  const screens = useApp((s) => s.screens);
  const createScreen = useApp((s) => s.createScreen);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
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
  const current = screens[screenId];
  if (!current) return null;
  const list = screensInDeck(screens, current.deckId);
  const idx = list.findIndex((s) => s.id === screenId);
  const go = (i: number) => {
    const s = list[i];
    if (s) navigate({ name: 'edit', id: s.id });
  };
  return (
    <div ref={root} className="relative flex-none" data-tour="screens">
      {open && (
        <div className="glass-strong absolute bottom-full left-1/2 mb-3 w-[min(92vw,640px)] -translate-x-1/2 overflow-hidden rounded-3xl" data-testid="screens-panel">
          <Filmstrip screenId={screenId} />
        </div>
      )}
      <div className="flex items-center gap-0.5">
        <button type="button" className="glass-btn" aria-label={t('bar.prevScreen')} disabled={idx <= 0} onClick={() => go(idx - 1)}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        <button type="button" className="glass-btn border-2 border-white/70 font-extrabold" aria-expanded={open} aria-label={t('editor.screens')} data-tip={t('editor.screens')} data-testid="screens-toggle" onClick={() => setOpen(!open)}>
          {idx + 1}/{list.length}
        </button>
        <button type="button" className="glass-btn" aria-label={t('bar.nextScreen')} disabled={idx < 0 || idx >= list.length - 1} onClick={() => go(idx + 1)}>
          <ChevronRight size={18} aria-hidden />
        </button>
        <button
          type="button"
          className="glass-btn"
          aria-label={t('editor.addScreen')}
          data-tip={t('editor.addScreen')}
          data-testid="screen-add"
          onClick={() => navigate({ name: 'edit', id: createScreen({ deckId: current.deckId }) })}
        >
          <Plus size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}
