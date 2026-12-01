import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Gamepad2, Image as ImageIcon, LayoutGrid, Pencil, Pin, PinOff, Redo2, Undo2 } from 'lucide-react';
import { ScreenSwitcher } from './ScreenSwitcher';
import { t } from '@/i18n';
import type { TKey } from '@/i18n';
import { useApp } from '@/store/useApp';
import { widgetDefinitions } from '@/widgets/registry';
import type { WidgetDefinition } from '@/widgets/types';
import { BackgroundPicker } from './BackgroundPicker';

const CAT_COLOR: Record<string, string> = { content: 'var(--coral)', time: 'var(--sky)', class: 'var(--mint)', tools: 'var(--lilac)', games: 'var(--sun)' };
const BAR_KEY = 'ts.bar';
const DEFAULT_BAR = ['groups', 'picker', 'poll', 'traffic', 'text', 'image', 'timer', 'clock'];

function loadBar(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BAR_KEY) ?? 'null') as unknown;
    if (Array.isArray(raw)) {
      const known = new Set(widgetDefinitions.map((d) => d.type as string));
      return raw.filter((x): x is string => typeof x === 'string' && known.has(x));
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_BAR;
}

function Tile({ def, onClick, pinned, editing, labelled }: { def: WidgetDefinition; onClick: () => void; pinned?: boolean; editing?: boolean; labelled?: boolean }) {
  const Icon = def.icon;
  const c = CAT_COLOR[def.category] ?? 'var(--primary)';
  return (
    <button
      type="button"
      data-testid={`add-${def.type}`}
      data-tip={`${t(def.label)} – ${t(def.description)}`}
      aria-label={labelled ? undefined : t(def.label)}
      aria-pressed={editing ? !!pinned : undefined}
      onClick={onClick}
      className={`group flex flex-none flex-col items-center gap-1 rounded-2xl px-1 py-1 text-center text-xs font-bold normal-case tracking-normal text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-95 ${labelled ? 'w-[70px]' : 'w-[54px]'}`}
    >
      <span className="relative grid h-12 w-12 place-items-center rounded-2xl shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: c }}>
        <Icon size={24} aria-hidden color="#fff" />
        {editing && (
          <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-black shadow">
            {pinned ? <Pin size={12} aria-hidden /> : <PinOff size={12} aria-hidden />}
          </span>
        )}
      </span>
      {labelled && <span className="line-clamp-2 leading-tight">{t(def.label)}</span>}
    </button>
  );
}

/** Spodná plávajúca lišta widgetov: obľúbené nástroje, panel „Viac“ (všetky ostatné) a pozadie plochy. */
export function WidgetBar({ screenId }: { screenId: string }) {
  const addWidget = useApp((s) => s.addWidget);
  const toast = useApp((s) => s.toast);
  const screen = useApp((s) => s.screens[screenId]);
  const history = useApp((s) => s.history[screenId]);
  const undo = useApp((s) => s.undo);
  const redo = useApp((s) => s.redo);
  const [bar, setBar] = useState<string[]>(loadBar);
  const [panel, setPanel] = useState<'more' | 'bg' | 'games' | null>(null);
  const [editing, setEditing] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ts.bar.collapsed') === '1';
    } catch {
      return false;
    }
  });
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BAR_KEY, JSON.stringify(bar));
    } catch {
      /* ignore */
    }
  }, [bar]);
  useEffect(() => {
    try {
      localStorage.setItem('ts.bar.collapsed', collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);
  useEffect(() => {
    if (!panel) return;
    const down = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) {
        setPanel(null);
        setEditing(false);
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPanel(null);
        setEditing(false);
      }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('keydown', key);
    };
  }, [panel]);

  if (!screen) return null;
  const byType = new Map(widgetDefinitions.map((d) => [d.type as string, d]));
  // Hry majú vlastnú ponuku (tlačidlo „Hry“), preto sa nezobrazujú medzi pripnutými ani v paneli „Viac“.
  const tools = widgetDefinitions.filter((d) => d.category !== 'games');
  const games = widgetDefinitions.filter((d) => d.category === 'games');
  const pinned = bar.map((x) => byType.get(x)).filter((d): d is WidgetDefinition => !!d && d.category !== 'games');
  const rest = tools.filter((d) => !bar.includes(d.type));

  const add = (d: WidgetDefinition) => {
    if (addWidget(screenId, d.type)) toast(t('editor.widgetAdded', { name: t(d.label) }), { ms: 1500 });
    setPanel(null);
  };
  const toggle = (d: WidgetDefinition) => setBar((cur) => (cur.includes(d.type) ? cur.filter((x) => x !== d.type) : [...cur, d.type]));

  if (collapsed) {
    return (
      <div className="pointer-events-none flex min-w-0 flex-1 justify-center">
        <button type="button" className="glass pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold" data-testid="bar-expand" onClick={() => setCollapsed(false)}>
          <ChevronUp size={18} aria-hidden /> {t('bar.expand')}
        </button>
      </div>
    );
  }

  return (
    <div ref={root} className="pointer-events-none flex min-w-0 flex-1 flex-col items-center gap-2" data-testid="widget-bar" data-tour="palette">
      {panel === 'more' && (
        <section aria-label={t('bar.more')} data-testid="bar-more" style={{ background: 'rgba(20,16,48,.72)' }} className="glass pointer-events-auto max-h-[60vh] w-full max-w-xl overflow-auto rounded-3xl p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="display text-lg font-extrabold">{t('bar.moreTitle')}</h2>
            <button type="button" className="btn min-h-9 gap-1.5 rounded-full border-white/40 bg-transparent text-white" data-testid="bar-edit" aria-pressed={editing} onClick={() => setEditing(!editing)}>
              {editing ? <Check size={16} aria-hidden /> : <Pencil size={16} aria-hidden />}
              {editing ? t('bar.editDone') : t('bar.edit')}
            </button>
          </div>
          {editing && <p className="mb-3 rounded-xl border border-dashed border-white/40 p-2 text-sm text-white/80">{t('bar.editHint')}</p>}
          <ul className="grid grid-cols-4 gap-x-1 gap-y-2 sm:grid-cols-5">
            {(editing ? tools : rest).map((d) => (
              <li key={d.type} className="flex justify-center">
                <Tile labelled def={d} editing={editing} pinned={bar.includes(d.type)} onClick={() => (editing ? toggle(d) : add(d))} />
              </li>
            ))}
          </ul>
          {!editing && rest.length === 0 && <p className="text-sm text-white/70">{t('bar.allPinned')}</p>}
        </section>
      )}
      {panel === 'games' && (
        <section aria-label={t('bar.gamesTitle')} data-testid="bar-games" style={{ background: 'rgba(20,16,48,.72)' }} className="glass pointer-events-auto max-h-[60vh] w-full max-w-2xl overflow-auto rounded-3xl p-4">
          <h2 className="display mb-3 text-lg font-extrabold">{t('bar.gamesTitle')}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {games.map((d) => {
              const Icon = d.icon;
              return (
                <li key={d.type}>
                  <button
                    type="button"
                    data-testid={`game-card-${d.type}`}
                    onClick={() => add(d)}
                    className="flex h-full w-full items-start gap-3 rounded-2xl border border-white/30 bg-white/10 p-3 text-left transition-colors hover:bg-white/20 active:scale-[0.98]"
                  >
                    <span className="grid h-14 w-14 flex-none place-items-center rounded-2xl shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: 'var(--sun)' }}>
                      <Icon size={28} aria-hidden color="#1f1b2e" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-base font-extrabold">{t(d.label)}</span>
                      <span className="block text-sm text-white/80">{t(d.description)}</span>
                      <span className="mt-1 block text-xs font-bold text-white/70">{t(d.type === 'game-tug' ? 'bar.gamesPlayers2' : 'bar.gamesPlayers')}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {panel === 'bg' && (
        <section aria-label={t('editor.background')} data-testid="bar-bg" className="glass-strong pointer-events-auto max-h-[60vh] w-full max-w-md overflow-auto rounded-3xl p-4">
          <h2 className="display mb-2 text-lg font-extrabold">{t('editor.background')}</h2>
          <BackgroundPicker screenId={screenId} background={screen.background} />
        </section>
      )}
      <div className="glass pointer-events-auto flex max-w-full items-center gap-1 rounded-[28px] px-3 py-2" data-testid="dock">
        <div className="flex min-w-0 items-end gap-1 overflow-x-auto overflow-y-hidden pt-1">
          <button
            type="button"
            data-testid="bar-background"
            data-tip={t('bar.backgroundTip')}
            aria-label={t('bar.background')}
            aria-expanded={panel === 'bg'}
            onClick={() => setPanel(panel === 'bg' ? null : 'bg')}
            className="flex w-[54px] flex-none flex-col items-center gap-1 rounded-2xl px-1 py-1 text-center text-xs font-bold normal-case tracking-normal text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: 'var(--primary)' }}>
              <ImageIcon size={24} aria-hidden color="#fff" />
            </span>
          </button>
          {pinned.map((d) => (
            <Tile key={d.type} def={d} onClick={() => add(d)} />
          ))}
          <button
            type="button"
            data-testid="bar-games-btn"
            data-tip={t('bar.gamesTip')}
            aria-label={t('bar.games')}
            aria-expanded={panel === 'games'}
            onClick={() => setPanel(panel === 'games' ? null : 'games')}
            className="flex w-[54px] flex-none flex-col items-center gap-1 rounded-2xl px-1 py-1 text-center text-xs font-bold normal-case tracking-normal text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: 'var(--sun)', outline: panel === 'games' ? '3px solid #fff' : undefined, outlineOffset: 2 }}>
              <Gamepad2 size={24} aria-hidden color="#1f1b2e" />
            </span>
          </button>
          <button
            type="button"
            data-testid="bar-more-btn"
            data-tip={t('bar.moreTip')}
            aria-label={t('bar.more')}
            aria-expanded={panel === 'more'}
            onClick={() => setPanel(panel === 'more' ? null : 'more')}
            className="flex w-[54px] flex-none flex-col items-center gap-1 rounded-2xl px-1 py-1 text-center text-xs font-bold normal-case tracking-normal text-white transition-transform duration-150 hover:-translate-y-0.5 active:scale-95"
          >
            <span className="grid h-12 w-12 place-items-center rounded-2xl shadow-[inset_0_-3px_0_rgb(0_0_0/0.2)]" style={{ background: 'color-mix(in srgb, var(--primary) 70%, #000)', outline: panel === 'more' ? '3px solid #fff' : undefined, outlineOffset: 2 }}>
              <LayoutGrid size={24} aria-hidden color="#fff" />
            </span>
          </button>
        </div>
        <span className="mx-1 h-9 w-px flex-none bg-white/40" aria-hidden />
        <ScreenSwitcher screenId={screenId} />
        <span className="mx-1 h-9 w-px flex-none bg-white/40" aria-hidden />
        <div className="flex flex-none items-center" role="group" aria-label={t('common.undo')}>
          <button type="button" className="glass-btn" aria-label={t('common.undo')} title={`${t('common.undo')} (Ctrl+Z)`} data-tour="undo" data-testid="undo" disabled={!history?.past.length} onClick={() => undo(screenId)}>
            <Undo2 size={20} aria-hidden />
          </button>
          <button type="button" className="glass-btn" aria-label={t('common.redo')} title={`${t('common.redo')} (Ctrl+Y)`} data-testid="redo" disabled={!history?.future.length} onClick={() => redo(screenId)}>
            <Redo2 size={20} aria-hidden />
          </button>
        </div>
        <button type="button" className="glass-btn flex-none" aria-label={t('bar.collapse')} data-tip={t('bar.collapse')} data-testid="bar-collapse" onClick={() => { setPanel(null); setCollapsed(true); }}>
          <ChevronDown size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export type { TKey };
