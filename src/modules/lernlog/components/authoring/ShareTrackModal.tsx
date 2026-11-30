import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Link2, QrCode } from 'lucide-react';
import { LearningTrack } from '../../types/lernlog';
import { HbsBadge, HbsButton, HbsModal } from '../ui/HbsUi';

interface ShareTrackModalProps {
  isOpen: boolean;
  onClose: () => void;
  track: LearningTrack | null;
}

export const ShareTrackModal: React.FC<ShareTrackModalProps> = ({
  isOpen,
  onClose,
  track,
}) => {
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  if (!track) return null;

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://lernlog.heimbuergeschule.de';
  const joinUrl = `${baseUrl}?join=${encodeURIComponent(track.joinCode)}`;

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title="Lernstrecke teilen & beitreten"
      subtitle={track.title}
      maxWidthClass="max-w-lg"
      footer={
        <HbsButton variant="secondary" onClick={onClose}>
          Schließen
        </HbsButton>
      }
    >
      <div className="space-y-5">
        {track.status !== 'published' && (
          <div className="p-3 rounded-xl bg-hbs-amber-light border border-hbs-amber/30 text-hbs-amber-dark text-xs sm:text-sm font-semibold">
            Hinweis: Diese Lernstrecke steht noch auf „Entwurf“. Veröffentliche sie, damit Schüler:innen sie nach dem Beitritt öffnen können.
          </div>
        )}

        <div className="flex flex-col items-center justify-center p-5 bg-hbs-bg rounded-2xl border border-hbs-slate-border gap-3">
          <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
            <QRCodeSVG value={joinUrl} size={172} includeMargin />
          </div>
          <div className="flex items-center gap-2 text-xs text-hbs-slate-muted font-semibold">
            <QrCode className="w-4 h-4 text-hbs-blue" />
            <span>Für iPad-Kamera / Smartboard scannen</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-hbs-slate-border space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted">
              Beitrittscode
            </span>
            <HbsBadge
              label={track.mode === 'stationsarbeit' ? 'Stationsarbeiten' : 'Lerntheke'}
              variant="teal"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-2xl font-black tracking-widest text-hbs-slate-dark">
              {track.joinCode}
            </span>
            <HbsButton
              variant="secondary"
              onClick={() => copyText(track.joinCode, 'code')}
            >
              {copiedType === 'code' ? (
                <>
                  <Check className="w-4 h-4 text-hbs-teal" /> Kopiert
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" /> Code kopieren
                </>
              )}
            </HbsButton>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-hbs-slate-border space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-hbs-slate-muted block">
            Direktlink
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={joinUrl}
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-hbs-slate truncate"
            />
            <HbsButton
              variant="primary"
              onClick={() => copyText(joinUrl, 'link')}
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-4 h-4" /> Kopiert
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" /> Link
                </>
              )}
            </HbsButton>
          </div>
        </div>
      </div>
    </HbsModal>
  );
};
