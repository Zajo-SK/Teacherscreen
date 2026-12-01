import { useEffect, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';
import { Modal } from '@/components/ui';
import { Segmented } from '@/components/forms';
import { t, type TKey } from '@/i18n';
import { useApp } from '@/store/useApp';
import { api, type FeedbackKind } from './api';
import { describeError } from './useCloud';

const MAX_SIDE = 1400;

/** Zmenší obrázok a uloží ako JPEG (data URL), aby správa ostala malá. */
export async function shrinkImage(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  if (!g) throw new Error('canvas');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', 0.72);
}

/** Formulár na pripomienky a nahlásenie chýb (s voliteľným obrázkom / snímkou obrazovky). */
export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useApp((s) => s.toast);
  const [kind, setKind] = useState<FeedbackKind>('bug');
  const [message, setMessage] = useState('');
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onPaste = async (e: ClipboardEvent) => {
      const f = Array.from(e.clipboardData?.files ?? []).find((x) => x.type.startsWith('image/'));
      if (!f) return;
      e.preventDefault();
      try {
        setShot(await shrinkImage(f));
      } catch {
        /* nečitateľný obrázok ignorujeme */
      }
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [open]);

  const send = async () => {
    if (message.trim().length < 3) {
      toast(t('feedback.tooShort'), { tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      await api.sendFeedback({ kind, message: message.trim(), screenshot: shot });
      toast(t('feedback.sent'), { tone: 'success' });
      setMessage('');
      setShot(null);
      onClose();
    } catch (e) {
      toast(t('feedback.failed') + (import.meta.env.DEV ? ` ${t(describeError(e) as TKey)}` : ''), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={t('feedback.title')}>
      <div data-testid="feedback-dialog">
        <p className="mb-3 text-sm text-muted">{t('feedback.intro')}</p>
        <Segmented<FeedbackKind>
          label={t('feedback.kind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'bug', label: t('feedback.kind.bug') },
            { value: 'idea', label: t('feedback.kind.idea') },
            { value: 'other', label: t('feedback.kind.other') },
          ]}
        />
        <label className="label" htmlFor="feedback-msg">{t('feedback.message')}</label>
        <textarea id="feedback-msg" data-testid="feedback-message" className="input mb-3 min-h-28" rows={5} maxLength={4000} placeholder={t('feedback.placeholder')} value={message} onChange={(e) => setMessage(e.target.value)} />
        {shot ? (
          <div className="relative mb-3 inline-block">
            <img src={shot} alt="" className="max-h-40 rounded-xl border border-line" data-testid="feedback-shot" />
            <button type="button" className="btn btn-icon absolute right-1 top-1" aria-label={t('feedback.shotRemove')} onClick={() => setShot(null)}>
              <X size={16} aria-hidden />
            </button>
          </div>
        ) : (
          <div className="mb-3">
            <label className="btn cursor-pointer">
              <ImagePlus size={18} aria-hidden /> {t('feedback.shotAdd')}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                data-testid="feedback-file"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    setShot(await shrinkImage(f));
                  } catch {
                    /* nečitateľný obrázok ignorujeme */
                  }
                }}
              />
            </label>
            <p className="mt-1 text-xs text-muted">{t('feedback.shotHint')}</p>
          </div>
        )}
        <p className="mb-4 text-xs text-muted">{t('feedback.info')}</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>{t('common.cancel')}</button>
          <button type="button" className="btn btn-primary" data-testid="feedback-send" disabled={busy} onClick={() => void send()}>
            <Send size={16} aria-hidden /> {t('feedback.send')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
