import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  MAX_AUDIO_FILE_BYTES,
  audioExtensionForMimeType,
  formatRecordingDuration,
  mapMediaPermissionError,
  mapSpeechRecognitionError,
  mergeTranscriptText,
  pickPreferredAudioMimeType,
  resolveDefaultVoiceMode,
  validateAudioFile,
} from '../app/lib/voiceToText.ts';

describe('voiceToText helpers', () => {
  test('mergeTranscriptText nối văn bản mới sạch sẽ và tôn trọng giới hạn độ dài', () => {
    assert.equal(
      mergeTranscriptText('', '  Lấy 5 bao   xi măng Hà Tiên  '),
      'Lấy 5 bao xi măng Hà Tiên',
    );
    assert.equal(
      mergeTranscriptText('Lấy 5 bao xi măng', 'cho anh Ba, ghi nợ'),
      'Lấy 5 bao xi măng cho anh Ba, ghi nợ',
    );
    assert.equal(mergeTranscriptText('Đơn cũ', '   '), 'Đơn cũ');
    assert.equal(mergeTranscriptText('abc', 'defgh', 6), 'abc de');
  });

  test('formatRecordingDuration định dạng MM:SS chính xác', () => {
    assert.equal(formatRecordingDuration(0), '00:00');
    assert.equal(formatRecordingDuration(9), '00:09');
    assert.equal(formatRecordingDuration(60), '01:00');
    assert.equal(formatRecordingDuration(-5), '00:00');
  });

  test('pickPreferredAudioMimeType ưu tiên audio/webm;codecs=opus rồi fallback', () => {
    assert.equal(
      pickPreferredAudioMimeType((mime) => mime === 'audio/webm;codecs=opus' || mime === 'audio/webm'),
      'audio/webm;codecs=opus',
    );
    assert.equal(
      pickPreferredAudioMimeType((mime) => mime === 'audio/mp4'),
      'audio/mp4',
    );
    assert.equal(pickPreferredAudioMimeType(() => false), '');
    assert.equal(pickPreferredAudioMimeType(undefined), '');
  });

  test('audioExtensionForMimeType ánh xạ đúng đuôi file kể cả khi có codecs', () => {
    assert.equal(audioExtensionForMimeType('audio/webm;codecs=opus'), '.webm');
    assert.equal(audioExtensionForMimeType('audio/ogg;codecs=opus'), '.ogg');
    assert.equal(audioExtensionForMimeType('audio/mp4'), '.m4a');
    assert.equal(audioExtensionForMimeType('audio/mpeg'), '.mp3');
    assert.equal(audioExtensionForMimeType('audio/wav'), '.wav');
  });

  test('validateAudioFile kiểm tra file rỗng, quá dung lượng và định dạng', () => {
    assert.equal(validateAudioFile(1024, 'audio/webm;codecs=opus', 'voice.webm'), null);
    assert.equal(validateAudioFile(2048, 'application/octet-stream', 'clip.m4a'), null);
    assert.ok(validateAudioFile(0, 'audio/webm', 'voice.webm'));
    assert.ok(validateAudioFile(MAX_AUDIO_FILE_BYTES + 1, 'audio/webm', 'voice.webm'));
    assert.ok(validateAudioFile(1024, 'text/plain', 'order.txt'));
  });

  test('resolveDefaultVoiceMode chọn chế độ phù hợp theo năng lực trình duyệt và STT server', () => {
    assert.equal(resolveDefaultVoiceMode(true, true, true), 'server');
    assert.equal(resolveDefaultVoiceMode(true, true, false), 'browser');
    assert.equal(resolveDefaultVoiceMode(false, true, false), 'server');
    assert.equal(resolveDefaultVoiceMode(true, false, true), 'browser');
    assert.equal(resolveDefaultVoiceMode(false, false, false), null);
  });

  test('mapSpeechRecognitionError và mapMediaPermissionError trả thông báo tiếng Việt rõ ràng', () => {
    assert.match(mapSpeechRecognitionError('not-allowed'), /microphone/i);
    assert.match(mapSpeechRecognitionError('no-speech'), /Không nghe rõ/i);
    assert.equal(mapSpeechRecognitionError('aborted'), '');
    assert.match(mapMediaPermissionError('NotAllowedError'), /quyền truy cập microphone/i);
    assert.match(mapMediaPermissionError('NotFoundError'), /Không tìm thấy microphone/i);
  });
});
