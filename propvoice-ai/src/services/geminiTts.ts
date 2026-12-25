import { ExtractionSession, TranscriptSegment } from '../types';

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeWavFromPcm16(pcmChunks: Uint8Array[], sampleRate = 24000): Blob {
  const totalBytes = pcmChunks.reduce((acc, c) => acc + c.byteLength, 0);
  const buffer = new ArrayBuffer(44 + totalBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + totalBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true); // byte rate
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, totalBytes, true);

  const outBytes = new Uint8Array(buffer, 44);
  let offset = 0;
  for (const chunk of pcmChunks) {
    outBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function getVoiceForSegment(seg: TranscriptSegment): string {
  if (seg.speaker_role === 'SALES') return 'Aoede';
  if (seg.speaker_role === 'CUSTOMER_1') {
    const isFemale = seg.speaker_label.toLowerCase().includes('chị') || seg.speaker_label.toLowerCase().includes('thảo');
    return isFemale ? 'Kore' : 'Puck';
  }
  if (seg.speaker_role === 'CUSTOMER_2') return 'Kore';
  return 'Fenrir';
}

async function synthesizeSegmentPcm(apiKey: string, text: string, voiceName: string): Promise<Uint8Array> {
  const candidateModels = [
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
    'gemini-2.5-flash-preview-tts',
  ];

  const body = JSON.stringify({
    contents: [
      {
        parts: [
          {
            text: `Đọc câu thoại tiếng Việt sau với giọng tự nhiên, trò chuyện đời thường giữa người với người (không đọc kiểu robot):\n${text}`,
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  let lastErr = '';
  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    if (res.ok) {
      const data = await res.json();
      const b64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!b64) throw new Error(`Model ${model} không trả về dữ liệu audio.`);
      return base64ToUint8Array(b64);
    }
    lastErr = `(${res.status} - ${model}): ${(await res.text()).slice(0, 180)}`;
    if (res.status !== 404) {
      throw new Error(`Gemini TTS lỗi ${lastErr}`);
    }
  }
  throw new Error(`Gemini TTS lỗi ${lastErr}`);
}

export async function generateNaturalSessionAudio(params: {
  apiKey: string;
  session: ExtractionSession;
  onProgress?: (current: number, total: number) => void;
}): Promise<ExtractionSession> {
  const { apiKey, session, onProgress } = params;
  const sampleRate = 24000;
  const bytesPerSec = sampleRate * 2; // 16-bit mono PCM
  const silenceBytes = new Uint8Array(Math.floor(0.35 * bytesPerSec));

  const chunks: Uint8Array[] = [];
  const updatedSegments: TranscriptSegment[] = [];
  let cursorSec = 0;

  for (let i = 0; i < session.segments.length; i++) {
    const seg = session.segments[i];
    onProgress?.(i + 1, session.segments.length);
    const voice = getVoiceForSegment(seg);
    const pcm = await synthesizeSegmentPcm(apiKey, seg.text, voice);
    const durSec = pcm.byteLength / bytesPerSec;

    updatedSegments.push({
      ...seg,
      start_sec: Number(cursorSec.toFixed(2)),
      end_sec: Number((cursorSec + durSec).toFixed(2)),
    });

    chunks.push(pcm);
    cursorSec += durSec;

    if (i < session.segments.length - 1) {
      chunks.push(silenceBytes);
      cursorSec += 0.35;
    }
  }

  const wavBlob = encodeWavFromPcm16(chunks, sampleRate);
  const audioUrl = URL.createObjectURL(wavBlob);

  return {
    ...session,
    duration_sec: Math.round(cursorSec),
    audio_url: audioUrl,
    audio_name: `${session.session_id}_natural.wav`,
    segments: updatedSegments,
  };
}
