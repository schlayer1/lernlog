import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const MAX_FILE_SIZE_BYTES = 30 * 1024 * 1024; // 30 MB pro Einzeldatei

const ALLOWED_EXTENSIONS = new Set([
  'pdf',
  'doc',
  'docx',
  'odt',
  'ppt',
  'pptx',
  'odp',
  'xls',
  'xlsx',
  'ods',
  'txt',
  'md',
  'csv',
  'json',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'svg',
  'mp3',
  'm4a',
  'wav',
  'mp4',
  'webm',
]);

const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'text/', 'video/'];
const ALLOWED_EXACT_MIMES = new Set([
  'application/pdf',
  'application/json',
  'application/msword',
  'application/vnd.ms-excel',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.text',
  'application/vnd.oasis.opendocument.spreadsheet',
  'application/vnd.oasis.opendocument.presentation',
  'application/octet-stream',
]);

function isOriginAllowed(urlStr: string, requestHost: string): boolean {
  try {
    const parsed = new URL(urlStr);
    const hostname = parsed.hostname.toLowerCase();
    const host = parsed.host.toLowerCase();
    if (requestHost && host === requestHost.toLowerCase()) return true;
    if (hostname === 'localhost' || hostname === '127.0.0.1') return true;
    const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return extraOrigins.includes(parsed.origin.toLowerCase());
  } catch {
    return false;
  }
}

function applyOriginProtection(req: any, res: any): boolean {
  const rawHost = req.headers?.['x-forwarded-host'] || req.headers?.host || '';
  const requestHost = (Array.isArray(rawHost) ? rawHost[0] : String(rawHost)).split(',')[0].trim();
  const rawOrigin = req.headers?.origin;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : (rawOrigin || '');
  const rawReferer = req.headers?.referer;
  const referer = Array.isArray(rawReferer) ? rawReferer[0] : (rawReferer || '');

  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Vary', 'Origin');

  if (origin && isOriginAllowed(origin, requestHost)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }

  if (req.method === 'OPTIONS') {
    if (origin && !isOriginAllowed(origin, requestHost)) {
      res.status(403).json({ error: 'CORS: Herkunft nicht erlaubt.' });
      return false;
    }
    res.status(200).end();
    return false;
  }

  if (origin) {
    if (!isOriginAllowed(origin, requestHost)) {
      res.status(403).json({ error: 'Zugriff verweigert: Unzulässige Herkunft (Origin).' });
      return false;
    }
    return true;
  }

  if (referer && isOriginAllowed(referer, requestHost)) {
    return true;
  }

  if (req.method === 'GET') {
    return true;
  }

  res.status(403).json({ error: 'Zugriff verweigert: Fehlender Origin-Header.' });
  return false;
}

function isAllowedUploadType(key: string, contentType: string): boolean {
  const ext = key.split('.').pop()?.toLowerCase() || '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return false;
  }

  const normalizedMime = (contentType || 'application/octet-stream').split(';')[0].trim().toLowerCase();
  if (ALLOWED_EXACT_MIMES.has(normalizedMime)) return true;
  return ALLOWED_MIME_PREFIXES.some((prefix) => normalizedMime.startsWith(prefix));
}

function getS3Client() {
  const accountId = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export default async function handler(req: any, res: any) {
  if (!applyOriginProtection(req, res)) return;

  const s3 = getS3Client();
  const bucketName = process.env.R2_BUCKET_NAME;

  if (req.method === 'GET') {
    return res.status(200).json({
      configured: Boolean(s3 && bucketName),
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Nur GET/POST-Anfragen sind zulässig.' });
  }

  if (!s3 || !bucketName) {
    return res.status(503).json({
      error:
        'Cloudflare R2 Umgebungsvariablen sind auf dem Server noch nicht konfiguriert (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME).',
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return res.status(400).json({ error: 'Ungültiger JSON-Body.' });
      }
    }
    body = body || {};

    const { action = 'upload', key, contentType = 'application/octet-stream', fileSize } = body;

    if (!key || typeof key !== 'string') {
      return res.status(400).json({ error: 'Dateischlüssel (key) fehlt oder ist ungültig.' });
    }

    const sanitizedKey = key.replace(/\.\./g, '').replace(/^\/+/, '');
    if (!sanitizedKey || !sanitizedKey.startsWith('lernlog/')) {
      return res.status(400).json({ error: 'Ungültiger LernLOG-Dateipfad.' });
    }

    if (action === 'upload') {
      if (!isAllowedUploadType(sanitizedKey, contentType)) {
        return res.status(400).json({
          error: 'Dateiformat oder MIME-Typ ist für die LernLOG-Dateiablage nicht zulässig.',
        });
      }

      const parsedSize = typeof fileSize === 'number' ? Math.floor(fileSize) : NaN;
      if (!Number.isFinite(parsedSize) || parsedSize <= 0 || parsedSize > MAX_FILE_SIZE_BYTES) {
        return res.status(413).json({
          error: 'Dateigröße fehlt oder überschreitet das maximale Limit von 30 MB.',
        });
      }

      const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: sanitizedKey,
        ContentType: contentType,
        ContentLength: parsedSize,
      });

      const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 900 });

      return res.status(200).json({
        success: true,
        action: 'upload',
        key: sanitizedKey,
        uploadUrl,
        expiresInSeconds: 900,
      });
    }

    if (action === 'download') {
      const command = new GetObjectCommand({
        Bucket: bucketName,
        Key: sanitizedKey,
      });

      const downloadUrl = await getSignedUrl(s3, command, { expiresIn: 3600 });

      return res.status(200).json({
        success: true,
        action: 'download',
        key: sanitizedKey,
        downloadUrl,
        expiresInSeconds: 3600,
      });
    }

    return res.status(400).json({ error: 'Unbekannte Aktion. Erlaubt: upload, download.' });
  } catch (err: any) {
    console.error('Fehler bei R2 Presigned URL:', err);
    return res.status(500).json({
      error: 'Fehler beim Erzeugen der signierten R2-URL.',
      details: err?.message || String(err),
    });
  }
}
