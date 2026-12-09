import { useCallback, useEffect, useRef, useState } from 'react';
import { generateGeminiTts } from '../services/apiService';
import { CoreStatus } from '../types';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

interface UseVoiceEngineOptions {
  wakeWord: string;
  voiceEngine: 'web' | 'gemini';
  voiceName: string;
  onCommandDetected: (transcript: string) => void;
  onStatusChange?: (status: CoreStatus) => void;
}

const BAR_COUNT = 28;
const IDLE_BARS = new Array(BAR_COUNT).fill(0.1);

export function useVoiceEngine({
  wakeWord,
  voiceEngine,
  voiceName,
  onCommandDetected,
  onStatusChange,
}: UseVoiceEngineOptions) {
  const [isListening, setIsListening] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [waveform, setWaveform] = useState<number[]>(IDLE_BARS);
  const [audioLevel, setAudioLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldRestartRef = useRef(false);
  const wakeActiveRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const supported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const stopMicVisualizer = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveform(IDLE_BARS);
    setAudioLevel(0);
  }, []);

  const startMicVisualizer = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(dataArray);
        const bars: number[] = [];
        let sum = 0;
        for (let i = 0; i < BAR_COUNT; i++) {
          const val = (dataArray[i % dataArray.length] || 0) / 255;
          bars.push(Math.max(0.1, val));
          sum += val;
        }
        setWaveform(bars);
        setAudioLevel(sum / BAR_COUNT);
        animFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      // Visualizer falls back cleanly if microphone analyser fails
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setIsSpeaking(false);
    setWaveform(IDLE_BARS);
    onStatusChange?.(isListening ? 'listening' : 'idle');
  }, [isListening, onStatusChange]);

  const stopListening = useCallback(() => {
    shouldRestartRef.current = false;
    setWakeWordEnabled(false);
    setIsListening(false);
    setInterimTranscript('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped
    }
    stopMicVisualizer();
    onStatusChange?.('idle');
  }, [onStatusChange, stopMicVisualizer]);

  const startRecognition = useCallback(
    (wakeOnly: boolean) => {
      if (!supported) {
        setVoiceError('Speech recognition requires Chrome or Edge on desktop.');
        return;
      }
      setVoiceError(null);
      const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechCtor) return;

      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }

      const rec = new SpeechCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';
      wakeActiveRef.current = wakeOnly;
      shouldRestartRef.current = continuousMode || wakeOnly;

      rec.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const txt = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += txt + ' ';
          } else {
            interim += txt;
          }
        }

        const combined = (finalChunk || interim).trim();
        setInterimTranscript(interim.trim());

        // Allow interruption while speaking
        if (combined.length > 2 && isSpeaking) {
          stopSpeaking();
        }

        if (finalChunk.trim()) {
          const spoken = finalChunk.trim();
          const lower = spoken.toLowerCase();
          const wake = wakeWord.toLowerCase().trim() || 'hey jarvis';

          if (wakeActiveRef.current) {
            const idx = lower.indexOf(wake);
            if (idx !== -1) {
              const afterWake = spoken.slice(idx + wake.length).replace(/^[,.\s]+/, '').trim();
              if (afterWake.length > 0) {
                onCommandDetected(afterWake);
              } else {
                // Wake word heard alone: switch into active capture
                wakeActiveRef.current = false;
                setInterimTranscript('Listening for your command...');
              }
            }
          } else {
            onCommandDetected(spoken);
            setInterimTranscript('');
            if (!continuousMode) {
              stopListening();
            }
          }
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setVoiceError('Microphone access was denied. Enable microphone permission in browser settings.');
          stopListening();
        } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setVoiceError(`Voice input notice: ${ev.error}`);
        }
      };

      rec.onend = () => {
        if (shouldRestartRef.current) {
          try {
            rec.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
          stopMicVisualizer();
          onStatusChange?.('idle');
        }
      };

      recognitionRef.current = rec;
      rec.start();
      setIsListening(true);
      setWakeWordEnabled(wakeOnly);
      onStatusChange?.('listening');
      startMicVisualizer();
    },
    [
      continuousMode,
      isSpeaking,
      onCommandDetected,
      onStatusChange,
      startMicVisualizer,
      stopListening,
      stopMicVisualizer,
      stopSpeaking,
      supported,
      wakeWord,
    ],
  );

  const speak = useCallback(
    async (text: string) => {
      const clean = text.replace(/```[\s\S]*?```/g, 'Code block generated on screen.').replace(/[*#`_]/g, '').trim();
      if (!clean) return;
      stopSpeaking();
      setIsSpeaking(true);
      onStatusChange?.('speaking');

      // Animated speech waveform cadence while speaking
      let phase = 0;
      const pulseTimer = window.setInterval(() => {
        phase += 0.4;
        const bars = Array.from({ length: BAR_COUNT }, (_, i) =>
          Math.max(0.15, Math.abs(Math.sin(phase + i * 0.45)) * 0.85),
        );
        setWaveform(bars);
        setAudioLevel(0.45);
      }, 90);

      const finish = () => {
        clearInterval(pulseTimer);
        setIsSpeaking(false);
        setWaveform(IDLE_BARS);
        setAudioLevel(0);
        onStatusChange?.(isListening ? 'listening' : 'idle');
      };

      if (voiceEngine === 'gemini') {
        try {
          const base64 = await generateGeminiTts(clean.slice(0, 1200), voiceName);
          const audio = new Audio(`data:audio/wav;base64,${base64}`);
          audioRef.current = audio;
          audio.onended = finish;
          audio.onerror = finish;
          await audio.play();
          return;
        } catch (err) {
          setVoiceError(err instanceof Error ? err.message : 'Gemini TTS failed, using browser voice.');
        }
      }

      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(clean.slice(0, 1200));
        utterance.rate = 1.02;
        utterance.pitch = 0.96;
        utterance.onend = finish;
        utterance.onerror = finish;
        window.speechSynthesis.speak(utterance);
      } else {
        finish();
      }
    },
    [isListening, onStatusChange, stopSpeaking, voiceEngine, voiceName],
  );

  useEffect(() => {
    return () => {
      shouldRestartRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      stopMicVisualizer();
    };
  }, [stopMicVisualizer]);

  return {
    supported,
    isListening,
    wakeWordEnabled,
    continuousMode,
    setContinuousMode,
    isSpeaking,
    interimTranscript,
    waveform,
    audioLevel,
    voiceError,
    startDirectListening: () => startRecognition(false),
    startWakeWordListening: () => startRecognition(true),
    stopListening,
    speak,
    stopSpeaking,
  };
}
