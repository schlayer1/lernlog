import React, { useEffect, useState } from 'react';
import { Download, ExternalLink, FileText, Loader2 } from 'lucide-react';
import { StoredFileRef } from '../../types/lernlog';
import { HbsButton, HbsModal } from './HbsUi';

interface FilePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  fileRef?: StoredFileRef;
  externalUrl?: string;
  textContent?: string;
  resolveFileUrl: (ref: StoredFileRef) => Promise<string | null>;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  fileRef,
  externalUrl,
  textContent,
  resolveFileUrl,
}) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let revokeUrl: string | null = null;
    if (!isOpen) return;

    if (!fileRef) {
      setResolvedUrl(externalUrl || null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    resolveFileUrl(fileRef)
      .then((url) => {
        if (!url) {
          setError('Datei konnte nicht geladen werden.');
        } else {
          setResolvedUrl(url);
          if (url.startsWith('blob:')) revokeUrl = url;
        }
      })
      .catch(() => setError('Fehler beim Laden der Datei.'))
      .finally(() => setLoading(false));

    return () => {
      if (revokeUrl) URL.revokeObjectURL(revokeUrl);
    };
  }, [isOpen, fileRef, externalUrl, resolveFileUrl]);

  const mime = fileRef?.mimeType || '';
  const isImage = mime.startsWith('image/');
  const isPdf = mime === 'application/pdf' || fileRef?.name.toLowerCase().endsWith('.pdf');
  const isTextData = mime.startsWith('text/') && resolvedUrl?.startsWith('data:text/plain');

  return (
    <HbsModal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle={fileRef ? `${fileRef.name} (${Math.max(1, Math.round(fileRef.size / 1024))} KB)` : undefined}
      maxWidthClass="max-w-4xl"
      footer={
        <>
          {resolvedUrl && (
            <a
              href={resolvedUrl}
              download={fileRef?.name || 'datei'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-hbs-blue hover:bg-hbs-blue-deep text-white text-sm font-bold transition-colors"
            >
              <Download className="w-4 h-4" /> Herunterladen
            </a>
          )}
          <HbsButton variant="secondary" onClick={onClose}>
            Schließen
          </HbsButton>
        </>
      }
    >
      {loading && (
        <div className="flex items-center justify-center py-12 text-hbs-slate-muted gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-hbs-blue" />
          <span>Datei wird geladen …</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
          {error}
        </div>
      )}

      {!loading && !error && textContent && (
        <div className="p-4 rounded-xl bg-hbs-bg-paper border border-hbs-slate-border whitespace-pre-wrap text-sm sm:text-base text-hbs-slate leading-relaxed">
          {textContent}
        </div>
      )}

      {!loading && !error && resolvedUrl && !textContent && (
        <>
          {isImage && (
            <div className="flex justify-center bg-slate-50 rounded-xl p-3 border border-slate-200">
              <img
                src={resolvedUrl}
                alt={title}
                className="max-h-[65vh] w-auto rounded-lg object-contain"
              />
            </div>
          )}

          {isPdf && (
            <iframe
              src={resolvedUrl}
              title={title}
              className="w-full h-[65vh] rounded-xl border border-slate-200 bg-slate-50"
            />
          )}

          {isTextData && (
            <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-hbs-slate whitespace-pre-wrap font-sans">
              {decodeURIComponent(resolvedUrl.split(',')[1] || '')}
            </pre>
          )}

          {!isImage && !isPdf && !isTextData && (
            <div className="p-6 rounded-xl bg-hbs-blue-soft border border-hbs-blue/20 text-center space-y-3">
              <FileText className="w-10 h-10 text-hbs-blue mx-auto" />
              <p className="text-sm font-semibold text-hbs-slate-dark">
                Für dieses Dateiformat steht eine direkte Vorschau nicht zur Verfügung.
              </p>
              <a
                href={resolvedUrl}
                download={fileRef?.name || 'datei'}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-hbs-blue text-white text-sm font-bold hover:bg-hbs-blue-deep"
              >
                <ExternalLink className="w-4 h-4" /> Datei öffnen / herunterladen
              </a>
            </div>
          )}
        </>
      )}
    </HbsModal>
  );
};
