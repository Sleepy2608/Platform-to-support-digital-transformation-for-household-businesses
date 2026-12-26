export type VoiceCaptureMode = 'browser' | 'server';

export type VoiceCaptureStatus =
  | 'idle'
  | 'requesting_mic'
  | 'recording'
  | 'transcribing'
  | 'error';

export interface AiHealthStatus {
  configured: boolean;
  sttConfigured?: boolean;
  provider: string;
  liveVerified: boolean;
}

export interface AiTranscribeResult {
  text: string;
  language: string;
  provider: string;
}

export interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
  readonly confidence?: number;
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

export interface SpeechRecognitionResultListLike {
  readonly length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionLike;

export const VIETNAMESE_LOCALE = 'vi-VN';
export const MAX_VOICE_RECORDING_SECONDS = 60;
export const MAX_AUDIO_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ORDER_TEXT_LENGTH = 4000;

export const ALLOWED_AUDIO_MIME_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/flac',
  'audio/aac',
]);

export const ALLOWED_AUDIO_EXTENSIONS = new Set([
  '.webm',
  '.ogg',
  '.wav',
  '.mp3',
  '.mp4',
  '.m4a',
  '.flac',
  '.aac',
]);

const PREFERRED_RECORDING_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
] as const;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructorLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructorLike;
    webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function supportsMediaRecording(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';
}

export function resolveDefaultVoiceMode(
  hasBrowserSpeech: boolean,
  hasMediaRecorder: boolean,
  sttConfigured: boolean,
): VoiceCaptureMode | null {
  if (sttConfigured && hasMediaRecorder) return 'server';
  if (hasBrowserSpeech) return 'browser';
  if (hasMediaRecorder) return 'server';
  return null;
}

export function mergeTranscriptText(
  existingText: string,
  recognizedText: string,
  maxLength = MAX_ORDER_TEXT_LENGTH,
): string {
  const cleanedRecognized = recognizedText.replace(/\s+/g, ' ').trim();
  if (!cleanedRecognized) return existingText;

  const cleanedExisting = existingText.trim();
  const combined = cleanedExisting ? `${cleanedExisting} ${cleanedRecognized}` : cleanedRecognized;
  return combined.length > maxLength ? combined.slice(0, maxLength).trimEnd() : combined;
}

export function formatRecordingDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function pickPreferredAudioMimeType(
  isTypeSupported?: (mimeType: string) => boolean,
): string {
  if (!isTypeSupported) return '';
  for (const mime of PREFERRED_RECORDING_MIME_TYPES) {
    try {
      if (isTypeSupported(mime)) return mime;
    } catch {
      // Continue trying fallback MIME types.
    }
  }
  return '';
}

export function audioExtensionForMimeType(mimeType: string): string {
  const base = mimeType.split(';', 1)[0].trim().toLowerCase();
  switch (base) {
    case 'audio/ogg':
      return '.ogg';
    case 'audio/mp4':
    case 'audio/m4a':
    case 'audio/x-m4a':
      return '.m4a';
    case 'audio/mpeg':
    case 'audio/mp3':
      return '.mp3';
    case 'audio/wav':
    case 'audio/x-wav':
    case 'audio/wave':
      return '.wav';
    case 'audio/flac':
      return '.flac';
    case 'audio/aac':
      return '.aac';
    default:
      return '.webm';
  }
}

export function validateAudioFile(size: number, mimeType: string, filename: string): string | null {
  if (!Number.isFinite(size) || size <= 0) {
    return 'Bản ghi âm trống. Vui lòng ghi âm lại.';
  }
  if (size > MAX_AUDIO_FILE_BYTES) {
    return 'Bản ghi âm vượt quá giới hạn 5MB. Vui lòng ghi âm ngắn hơn.';
  }
  const baseMime = (mimeType || '').split(';', 1)[0].trim().toLowerCase();
  const dotIndex = filename.lastIndexOf('.');
  const extension = dotIndex >= 0 ? filename.slice(dotIndex).toLowerCase() : '';

  const validMime = ALLOWED_AUDIO_MIME_TYPES.has(baseMime);
  const validExtFallback = (!baseMime || baseMime === 'application/octet-stream')
    && ALLOWED_AUDIO_EXTENSIONS.has(extension);

  if (!validMime && !validExtFallback) {
    return 'Định dạng âm thanh không được hỗ trợ. Hỗ trợ: webm, ogg, wav, mp3, m4a, mp4, flac, aac.';
  }
  return null;
}

export function mapSpeechRecognitionError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Chưa được cấp quyền truy cập microphone. Hãy cho phép microphone trong trình duyệt rồi thử lại.';
    case 'audio-capture':
      return 'Không tìm thấy microphone hoặc microphone đang được ứng dụng khác sử dụng.';
    case 'no-speech':
      return 'Không nghe rõ giọng nói hoặc âm thanh quá nhỏ. Vui lòng nói rõ hơn, thử lại hoặc nhập thủ công.';
    case 'network':
      return 'Lỗi kết nối dịch vụ nhận dạng giọng nói của trình duyệt. Vui lòng thử lại hoặc nhập thủ công.';
    case 'language-not-supported':
      return 'Trình duyệt không hỗ trợ nhận dạng tiếng Việt (vi-VN). Hãy chuyển sang chế độ máy chủ AI hoặc nhập thủ công.';
    case 'aborted':
      return '';
    default:
      return 'Nhận dạng giọng nói thất bại. Vui lòng thử lại hoặc nhập câu đặt hàng thủ công.';
  }
}

export function mapMediaPermissionError(errorName: string): string {
  switch (errorName) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Chưa được cấp quyền truy cập microphone. Hãy cho phép microphone trong cài đặt trình duyệt.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'Không tìm thấy microphone trên thiết bị. Vui lòng kết nối micro hoặc nhập thủ công.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Microphone đang bận hoặc không thể thu âm. Hãy đóng ứng dụng khác đang dùng micro rồi thử lại.';
    case 'SecurityError':
      return 'Trình duyệt chỉ cho phép thu âm qua HTTPS hoặc localhost.';
    default:
      return 'Không thể khởi động ghi âm giọng nói. Vui lòng kiểm tra microphone hoặc nhập thủ công.';
  }
}
