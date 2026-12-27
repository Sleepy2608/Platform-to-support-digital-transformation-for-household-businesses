'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Loader2, Mic, MicOff, Sparkles, Square, Trash2, Upload, X } from 'lucide-react';
import { apiClient } from '@/app/lib/apiClient';
import { useI18n } from '@/app/lib/i18n';
import {
  type AiHealthStatus,
  type AiTranscribeResult,
  MAX_VOICE_RECORDING_SECONDS,
  type SpeechRecognitionLike,
  VIETNAMESE_LOCALE,
  type VoiceCaptureMode,
  type VoiceCaptureStatus,
  audioExtensionForMimeType,
  formatRecordingDuration,
  getSpeechRecognitionConstructor,
  mapMediaPermissionError,
  mapSpeechRecognitionError,
  mergeTranscriptText,
  pickPreferredAudioMimeType,
  resolveDefaultVoiceMode,
  supportsMediaRecording,
  validateAudioFile,
} from '@/app/lib/voiceToText';
import type { CartResolvedPrice, CartUnit } from './OrderCartDrawer';

export interface AiOrderProposal {
  draftId: number | null;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | null;
  createdAt: string | null;
  provider: string;
  readyToApply: boolean;
  customerName: string | null;
  customer: { id: number; customerCode: string; customerName: string; phone?: string } | null;
  customerNeedsCreation: boolean;
  paymentType: 'CASH' | 'TRANSFER' | 'DEBT' | 'UNKNOWN';
  items: {
    requestedProductName: string;
    quantity: number | null;
    requestedUnit: string | null;
    product: {
      id: number; productCode: string; productName: string;
      imageUrl?: string; baseUnitName?: string; quantityOnHand?: number;
    } | null;
    units: CartUnit[];
    price: CartResolvedPrice | null;
    issues: string[];
  }[];
  ambiguities: string[];
  message: string;
}

const subscribeNoop = () => () => {};
const getBrowserSpeechSupport = () => getSpeechRecognitionConstructor() !== null;
const getMediaRecorderSupport = () => supportsMediaRecording();
const getServerFalse = () => false;

export function AiOrderInput({ onApply, cartHasItems }: {
  onApply: (proposal: AiOrderProposal) => Promise<void>;
  cartHasItems: boolean;
}) {
  const { tx, intlLocale } = useI18n();
  const [text, setText] = useState('');
  const [proposal, setProposal] = useState<AiOrderProposal | null>(null);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<AiOrderProposal[]>([]);

  const hasBrowserSpeech = useSyncExternalStore(subscribeNoop, getBrowserSpeechSupport, getServerFalse);
  const hasMediaRecorder = useSyncExternalStore(subscribeNoop, getMediaRecorderSupport, getServerFalse);
  const [sttConfigured, setSttConfigured] = useState(false);
  const [manualVoiceMode, setManualVoiceMode] = useState<VoiceCaptureMode | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<VoiceCaptureStatus>('idle');
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [voiceNotice, setVoiceNotice] = useState('');

  const voiceMode = manualVoiceMode ?? resolveDefaultVoiceMode(hasBrowserSpeech, hasMediaRecorder, sttConfigured);

  const revision = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const discardRecordingRef = useRef(false);
  const browserFinalRef = useRef('');
  const browserInterimRef = useRef('');
  const browserErroredRef = useRef(false);
  const isMountedRef = useRef(true);

  const clearRecordingTimer = () => {
    if (recordingTimerRef.current !== null) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const stopMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const loadDrafts = async () => {
    try {
      setDrafts(await apiClient.get<AiOrderProposal[]>('/api/ai/drafts'));
    } catch {
      // Parsing errors remain the primary feedback; the queue can be retried on refresh.
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    let active = true;
    void apiClient.get<AiOrderProposal[]>('/api/ai/drafts')
      .then((items) => { if (active) setDrafts(items); })
      .catch(() => undefined);

    void apiClient.get<AiHealthStatus>('/api/ai/health')
      .then((health) => {
        if (!active) return;
        setSttConfigured(Boolean(health?.sttConfigured));
      })
      .catch(() => undefined);

    return () => {
      active = false;
      isMountedRef.current = false;
      discardRecordingRef.current = true;
      clearRecordingTimer();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore teardown errors.
      }
      recognitionRef.current = null;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore teardown errors.
        }
      }
      mediaRecorderRef.current = null;
      stopMediaStream();
    };
  }, []);

  const applyRecognizedText = (recognized: string) => {
    revision.current++;
    setText((current) => mergeTranscriptText(current, recognized));
    setProposal(null);
    setError('');
    setVoiceError('');
    setVoiceNotice(
      tx(
        'Đã chuyển giọng nói thành văn bản. Bạn có thể chỉnh sửa nội dung trước khi xem gợi ý đơn hàng.',
        'Voice transcribed to text. You can edit the content before previewing the order.'
      )
    );
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const startDurationTimer = (onLimitReached: () => void) => {
    clearRecordingTimer();
    let elapsed = 0;
    setRecordingSeconds(0);
    recordingTimerRef.current = setInterval(() => {
      elapsed += 1;
      setRecordingSeconds(elapsed);
      if (elapsed >= MAX_VOICE_RECORDING_SECONDS) {
        clearRecordingTimer();
        onLimitReached();
      }
    }, 1000);
  };

  const uploadAudioForTranscription = async (blob: Blob, filename: string) => {
    const validationError = validateAudioFile(blob.size, blob.type, filename);
    if (validationError) {
      setVoiceError(validationError);
      setVoiceStatus('error');
      return;
    }
    setVoiceStatus('transcribing');
    setVoiceError('');
    setVoiceNotice('');
    try {
      const formData = new FormData();
      formData.append('audio', blob, filename);
      formData.append('language', 'vi');
      const result = await apiClient.upload<AiTranscribeResult>('/api/ai/transcribe', formData);
      if (!isMountedRef.current) return;
      if (!result?.text?.trim()) {
        setVoiceError(
          tx(
            'Không nghe rõ giọng nói trong bản ghi âm. Vui lòng nói rõ hơn hoặc nhập thủ công.',
            'No clear speech detected in the recording. Please speak clearly or type manually.'
          )
        );
        setVoiceStatus('error');
        return;
      }
      applyRecognizedText(result.text);
      setVoiceStatus('idle');
    } catch (err) {
      if (!isMountedRef.current) return;
      setVoiceError(
        err instanceof Error
          ? err.message
          : tx(
              'Không thể chuyển giọng nói thành văn bản. Vui lòng thử lại hoặc nhập thủ công.',
              'Unable to transcribe audio. Please retry or type manually.'
            )
      );
      setVoiceStatus('error');
    }
  };

  const startBrowserSpeechCapture = () => {
    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setVoiceError(
        tx(
          'Trình duyệt hiện tại không hỗ trợ nhận dạng giọng nói trực tiếp.',
          'Your browser does not support live speech recognition.'
        )
      );
      setVoiceStatus('error');
      return;
    }

    discardRecordingRef.current = false;
    browserFinalRef.current = '';
    browserInterimRef.current = '';
    browserErroredRef.current = false;
    setInterimTranscript('');
    setVoiceError('');
    setVoiceNotice('');

    const recognition = new SpeechRecognitionCtor();
    recognition.lang = VIETNAMESE_LOCALE;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      if (!isMountedRef.current) return;
      setVoiceStatus('recording');
      startDurationTimer(() => {
        try {
          recognition.stop();
        } catch {
          // Ignore stop errors if already ended.
        }
      });
    };

    recognition.onresult = (event) => {
      if (!isMountedRef.current) return;
      let finalChunk = '';
      let interimChunk = '';
      for (let i = 0; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0]?.transcript || '';
        if (result.isFinal) {
          finalChunk += `${transcript} `;
        } else {
          interimChunk += `${transcript} `;
        }
      }
      browserFinalRef.current = finalChunk.trim();
      browserInterimRef.current = interimChunk.trim();
      setInterimTranscript(mergeTranscriptText(browserFinalRef.current, browserInterimRef.current));
    };

    recognition.onerror = (event) => {
      if (!isMountedRef.current || discardRecordingRef.current) return;
      browserErroredRef.current = true;
      const mapped = mapSpeechRecognitionError(event.error);
      if (mapped) {
        const fallbackHint = (event.error === 'network' || event.error === 'service-not-allowed')
          && sttConfigured && hasMediaRecorder
          ? tx(' Bạn có thể chuyển sang chế độ “Thu âm gửi AI”.', ' You can switch to "Server AI" mode.')
          : '';
        setVoiceError(mapped + fallbackHint);
        setVoiceStatus('error');
      }
    };

    recognition.onend = () => {
      clearRecordingTimer();
      recognitionRef.current = null;
      if (!isMountedRef.current) return;

      const captured = mergeTranscriptText(browserFinalRef.current, browserInterimRef.current);
      setInterimTranscript('');

      if (discardRecordingRef.current) {
        setVoiceStatus('idle');
        return;
      }

      if (captured) {
        applyRecognizedText(captured);
        setVoiceStatus('idle');
      } else if (!browserErroredRef.current) {
        setVoiceError(
          tx(
            'Không nghe rõ giọng nói hoặc chất lượng âm thanh kém. Vui lòng nói rõ hơn, thử lại hoặc nhập thủ công.',
            'No clear speech detected or poor audio quality. Please retry or type manually.'
          )
        );
        setVoiceStatus('error');
      }
    };

    recognitionRef.current = recognition;
    try {
      setVoiceStatus('requesting_mic');
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setVoiceError(
        tx(
          'Không thể bắt đầu nhận dạng giọng nói. Vui lòng thử lại hoặc nhập thủ công.',
          'Unable to start speech recognition. Please retry or type manually.'
        )
      );
      setVoiceStatus('error');
    }
  };

  const startServerAudioCapture = async () => {
    if (!supportsMediaRecording()) {
      setVoiceError(
        tx('Trình duyệt không hỗ trợ ghi âm microphone.', 'Browser does not support microphone recording.')
      );
      setVoiceStatus('error');
      return;
    }

    discardRecordingRef.current = false;
    audioChunksRef.current = [];
    setVoiceError('');
    setVoiceNotice('');
    setInterimTranscript('');
    setVoiceStatus('requesting_mic');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      mediaStreamRef.current = stream;

      const preferredMime = pickPreferredAudioMimeType((mime) => MediaRecorder.isTypeSupported(mime));
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        clearRecordingTimer();
        stopMediaStream();
        mediaRecorderRef.current = null;
        if (!isMountedRef.current) return;
        setVoiceError(
          tx(
            'Lỗi trong quá trình thu âm. Vui lòng thử lại hoặc nhập thủ công.',
            'Audio recording failed. Please retry or type manually.'
          )
        );
        setVoiceStatus('error');
      };

      recorder.onstop = () => {
        clearRecordingTimer();
        stopMediaStream();
        mediaRecorderRef.current = null;
        if (!isMountedRef.current) return;

        if (discardRecordingRef.current) {
          audioChunksRef.current = [];
          setVoiceStatus('idle');
          return;
        }

        const resolvedMime = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: resolvedMime });
        audioChunksRef.current = [];
        const ext = audioExtensionForMimeType(resolvedMime);
        void uploadAudioForTranscription(blob, `voice-order${ext}`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setVoiceStatus('recording');
      startDurationTimer(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      });
    } catch (err) {
      stopMediaStream();
      if (!isMountedRef.current) return;
      const errorName = err instanceof Error ? err.name : '';
      setVoiceError(mapMediaPermissionError(errorName));
      setVoiceStatus('error');
    }
  };

  const startRecording = () => {
    if (voiceStatus === 'recording' || voiceStatus === 'requesting_mic' || voiceStatus === 'transcribing') return;
    if (voiceMode === 'server') {
      void startServerAudioCapture();
    } else if (voiceMode === 'browser') {
      startBrowserSpeechCapture();
    }
  };

  const stopRecording = () => {
    if (voiceMode === 'browser' && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        setVoiceStatus('idle');
      }
      return;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    discardRecordingRef.current = true;
    clearRecordingTimer();
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore abort errors.
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors.
      }
    }
    mediaRecorderRef.current = null;
    stopMediaStream();
    audioChunksRef.current = [];
    setVoiceStatus('idle');
    setVoiceError('');
  };

  const handleAudioFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    void uploadAudioForTranscription(file, file.name);
  };

  const parse = async () => {
    const requestRevision = ++revision.current;
    setLoading(true);
    setError('');
    setProposal(null);
    try {
      const result = await apiClient.post<AiOrderProposal>('/api/ai/parse-order', { text: text.trim() });
      if (revision.current === requestRevision) {
        setProposal(result);
        if (result.draftId) setDrafts((current) => [result, ...current.filter((item) => item.draftId !== result.draftId)]);
      }
    } catch (err) {
      if (revision.current === requestRevision) {
        setError(
          err instanceof Error
            ? err.message
            : tx(
                'Chưa thể xử lý câu đặt hàng. Bạn có thể tạo đơn thủ công.',
                'Unable to parse order text. You can create the order manually.'
              )
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    setError('');
    try {
      await onApply(proposal);
      setProposal(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tx('Không thể đưa gợi ý vào giỏ hàng.', 'Unable to apply proposal to cart.')
      );
    } finally {
      setApplying(false);
    }
  };

  const reject = async (draft: AiOrderProposal) => {
    if (!draft.draftId) return;
    const reason = window.prompt(
      tx('Nhập lý do từ chối đơn nháp AI:', 'Enter reason for rejecting AI draft:')
    );
    if (!reason?.trim()) return;
    try {
      await apiClient.post(`/api/ai/drafts/${draft.draftId}/reject`, { reason: reason.trim() });
      setDrafts((current) => current.filter((item) => item.draftId !== draft.draftId));
      if (proposal?.draftId === draft.draftId) setProposal(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : tx('Không thể từ chối đơn nháp AI.', 'Unable to reject AI draft.')
      );
    }
  };

  const isVoiceBusy = voiceStatus === 'requesting_mic' || voiceStatus === 'recording' || voiceStatus === 'transcribing';
  const canSwitchVoiceMode = hasBrowserSpeech && hasMediaRecorder && sttConfigured;

  return (
    <section className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Sparkles className="h-5 w-5 text-indigo-600" />{' '}
          {tx('Nhập đơn bằng giọng nói hoặc câu tiếng Việt', 'AI Voice & Natural Language Order')}
        </div>
        {canSwitchVoiceMode && (
          <div className="inline-flex rounded-lg border border-indigo-200 bg-white p-0.5 text-xs font-semibold">
            <button
              type="button"
              disabled={isVoiceBusy}
              onClick={() => { setManualVoiceMode('browser'); setVoiceError(''); }}
              className={`rounded-md px-2.5 py-1 transition ${voiceMode === 'browser' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {tx('Trình duyệt (vi-VN)', 'Browser (vi-VN)')}
            </button>
            <button
              type="button"
              disabled={isVoiceBusy}
              onClick={() => { setManualVoiceMode('server'); setVoiceError(''); }}
              className={`rounded-md px-2.5 py-1 transition ${voiceMode === 'server' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {tx('Thu âm gửi AI', 'Server AI')}
            </button>
          </div>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {tx(
          'Ghi âm giọng nói tiếng Việt hoặc gõ mô tả đơn hàng, chỉnh sửa văn bản nếu cần rồi xem gợi ý để đưa vào giỏ.',
          'Record Vietnamese speech or type the order, edit the transcript if needed, then preview to add to cart.'
        )}
      </p>

      <label htmlFor="ai-order-text" className="sr-only">
        {tx('Câu đặt hàng', 'Order prompt')}
      </label>
      <textarea
        ref={textareaRef}
        id="ai-order-text"
        value={text}
        maxLength={4000}
        rows={3}
        onChange={(event) => {
          revision.current++;
          setText(event.target.value);
          setProposal(null);
          setError('');
          setVoiceNotice('');
        }}
        placeholder={tx(
          'Ví dụ: Lấy 5 bao xi măng Hà Tiên cho anh Ba, ghi nợ',
          'e.g., 5 bags of Ha Tien cement for Mr. Ba, on credit'
        )}
        className="mt-3 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm outline-none focus:border-indigo-500"
      />

      {voiceStatus === 'recording' && (
        <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 font-semibold">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
              {tx('Đang ghi âm tiếng Việt', 'Recording Vietnamese audio')} ({formatRecordingDuration(recordingSeconds)} / {formatRecordingDuration(MAX_VOICE_RECORDING_SECONDS)})
            </span>
            <span className="text-xs text-red-700">
              {voiceMode === 'server'
                ? tx('Bấm Dừng để chuyển thành văn bản', 'Click Stop to transcribe')
                : tx('Đang nhận dạng trực tiếp…', 'Transcribing live…')}
            </span>
          </div>
          {interimTranscript && (
            <p className="mt-1.5 rounded-lg bg-white/80 px-2.5 py-1.5 text-slate-800">
              {interimTranscript}
            </p>
          )}
        </div>
      )}

      {voiceStatus === 'transcribing' && (
        <div className="mt-2 flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm text-indigo-800" aria-live="polite">
          <Loader2 className="h-4 w-4 animate-spin" />
          {tx('Đang chuyển bản ghi âm tiếng Việt thành văn bản…', 'Transcribing Vietnamese audio…')}
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={loading || isVoiceBusy || !text.trim()}
          onClick={() => void parse()}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {loading
            ? tx('Đang đọc câu đặt hàng…', 'Parsing order…')
            : tx('Xem gợi ý đơn hàng', 'Preview AI order')}
        </button>

        {voiceMode && voiceStatus !== 'recording' && (
          <button
            type="button"
            disabled={loading || voiceStatus === 'requesting_mic' || voiceStatus === 'transcribing'}
            onClick={startRecording}
            aria-pressed={false}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm font-bold text-indigo-700 transition hover:bg-indigo-50 disabled:opacity-50"
          >
            {voiceStatus === 'requesting_mic' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            {voiceStatus === 'requesting_mic'
              ? tx('Đang mở micro…', 'Opening microphone…')
              : tx('Ghi âm giọng nói', 'Voice input')}
          </button>
        )}

        {voiceStatus === 'recording' && (
          <>
            <button
              type="button"
              onClick={stopRecording}
              aria-pressed={true}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-3.5 py-2 text-sm font-bold text-white hover:bg-red-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              {tx('Dừng ghi âm', 'Stop recording')}
            </button>
            <button
              type="button"
              onClick={cancelRecording}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <X className="h-4 w-4" />
              {tx('Hủy', 'Cancel')}
            </button>
          </>
        )}

        {sttConfigured && voiceStatus !== 'recording' && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,.webm,.ogg,.wav,.mp3,.m4a,.mp4,.flac,.aac"
              onChange={handleAudioFileChange}
              className="hidden"
              aria-label={tx('Tải file ghi âm tiếng Việt', 'Upload Vietnamese audio file')}
            />
            <button
              type="button"
              disabled={loading || isVoiceBusy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {tx('Tải file ghi âm', 'Upload audio')}
            </button>
          </>
        )}

        {text.trim() && !isVoiceBusy && (
          <button
            type="button"
            onClick={() => {
              revision.current++;
              setText('');
              setProposal(null);
              setError('');
              setVoiceNotice('');
              setVoiceError('');
            }}
            className="inline-flex items-center gap-1 rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {tx('Xóa nội dung', 'Clear text')}
          </button>
        )}

        {!voiceMode && (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <MicOff className="h-3.5 w-3.5" />
            {tx(
              'Trình duyệt chưa hỗ trợ thu âm trực tiếp; bạn có thể nhập văn bản thủ công.',
              'Browser does not support voice capture; please type manually.'
            )}
          </span>
        )}
      </div>

      {voiceNotice && (
        <p className="mt-2 text-xs font-medium text-emerald-700" aria-live="polite">{voiceNotice}</p>
      )}
      {voiceError && (
        <p role="alert" className="mt-2 text-sm text-amber-800">{voiceError}</p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      {proposal && (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4" aria-live="polite">
          <p className="text-sm text-slate-700">
            {tx('Khách:', 'Customer:')}{' '}
            <strong>{proposal.customer?.customerName || proposal.customerName || tx('Khách lẻ', 'Walk-in')}</strong>
            {' · '}
            {tx('Thanh toán:', 'Payment:')}{' '}
            <strong>
              {({
                CASH: tx('Tiền mặt', 'Cash'),
                TRANSFER: tx('Chuyển khoản', 'Bank transfer'),
                DEBT: tx('Ghi nợ', 'Debt'),
                UNKNOWN: tx('Chưa rõ', 'Unknown'),
              })[proposal.paymentType]}
            </strong>
          </p>
          {proposal.customerNeedsCreation && proposal.customerName && (
            <p className="rounded-lg bg-blue-50 p-2 text-sm font-semibold text-blue-800">
              {tx(
                `Khách hàng “${proposal.customerName}” chưa tồn tại và sẽ được tạo khi đưa đơn vào giỏ.`,
                `Customer "${proposal.customerName}" does not exist yet and will be created when added to cart.`
              )}
            </p>
          )}
          <ul className="divide-y divide-slate-100">
            {proposal.items.map((item, index) => (
              <li key={index} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
                <span>
                  {item.product?.productName || item.requestedProductName} — {item.quantity ?? '?'}{' '}
                  {item.price?.unitName || item.requestedUnit || tx('(chưa rõ đơn vị)', '(unit unclear)')}
                </span>
                <strong>
                  {item.price
                    ? Number(item.price.lineTotal).toLocaleString(intlLocale) + ' ₫'
                    : tx('Cần kiểm tra', 'Needs review')}
                </strong>
              </li>
            ))}
          </ul>
          {proposal.ambiguities.length > 0 && (
            <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p className="font-bold">
                {tx('Cần làm rõ trước khi đưa vào giỏ:', 'Needs clarification before adding to cart:')}
              </p>
              <ul className="mt-1 list-disc space-y-1 pl-5">{proposal.ambiguities.map((issue, index) => <li key={index}>{issue}</li>)}</ul>
              <p className="mt-2">
                {tx(
                  'Bạn có thể sửa câu phía trên và thử lại, hoặc chọn sản phẩm thủ công bên dưới.',
                  'You can edit the text above and retry, or select products manually below.'
                )}
              </p>
            </div>
          )}
          <p className="text-xs text-slate-500">{proposal.message}</p>
          {cartHasItems && (
            <p className="text-sm text-amber-800">
              {tx(
                'Giỏ đang có hàng. Hoàn tất hoặc xóa giỏ hiện tại trước khi dùng gợi ý này.',
                'Cart is not empty. Complete or clear the current cart before applying this proposal.'
              )}
            </p>
          )}
          <button type="button" disabled={!proposal.readyToApply || cartHasItems || applying}
            onClick={() => void apply()}
            className="rounded-xl bg-slate-950 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
            {applying
              ? tx('Đang chuẩn bị giỏ hàng…', 'Preparing cart…')
              : tx('Đưa vào giỏ để kiểm tra', 'Add to cart to review')}
          </button>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="mt-4 rounded-xl border border-indigo-100 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-slate-900">
              {tx(
                `Đơn nháp đang chờ duyệt (${drafts.length})`,
                `Pending AI drafts (${drafts.length})`
              )}
            </p>
            <button type="button" onClick={() => void loadDrafts()} className="text-xs font-bold text-indigo-700">
              {tx('Làm mới', 'Refresh')}
            </button>
          </div>
          <ul className="mt-2 divide-y divide-slate-100">
            {drafts.map((draft) => (
              <li key={draft.draftId} className="flex items-center justify-between gap-3 py-3">
                <button type="button" onClick={() => setProposal(draft)} className="min-w-0 text-left text-sm">
                  <span className="font-bold text-slate-800">
                    #{draft.draftId} · {draft.customer?.customerName || draft.customerName || tx('Khách lẻ', 'Walk-in')}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-slate-500">{draft.items.map((item) => `${item.quantity ?? '?'} ${item.product?.productName || item.requestedProductName}`).join(', ')}</span>
                </button>
                <button type="button" title={tx('Từ chối', 'Reject')} aria-label={tx('Từ chối', 'Reject')} onClick={() => void reject(draft)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
