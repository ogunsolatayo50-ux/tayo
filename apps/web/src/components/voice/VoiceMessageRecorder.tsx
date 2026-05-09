"use client";
/**
 * Telegram/WhatsApp-style voice message recorder
 * - Hold button to record
 * - Swipe LEFT to cancel
 * - Swipe UP to lock (release to send)
 * - Release without locking: cancel
 * - Locked mode: tap send button to send
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Lock, Send, Trash2, X } from "lucide-react";

interface VoiceMessageRecorderProps {
  onSend: (blob: Blob, duration: number) => void;
  onCancel?: () => void;
  disabled?: boolean;
}

type RecordingState = "idle" | "recording" | "locked" | "preview";

interface Waveform {
  bars: number[];
}

export default function VoiceMessageRecorder({
  onSend,
  onCancel,
  disabled,
}: VoiceMessageRecorderProps) {
  const [state, setState] = useState<RecordingState>("idle");
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 });
  const [cancelHint, setCancelHint] = useState(false);
  const [lockHint, setLockHint] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const startPosRef = useRef({ x: 0, y: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const sentPreviewBlobRef = useRef<Blob | null>(null);

  const CANCEL_THRESHOLD = -80;  // px left
  const LOCK_THRESHOLD   = -60;  // px up

  const startRecording = useCallback(async () => {
    if (disabled) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 48000, echoCancellation: true, noiseSuppression: true } });
      const ctx = new AudioContext({ sampleRate: 48000 });
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      analyserRef.current = analyser;

      const mr = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      mediaRecorderRef.current = mr;
      chunksRef.current = [];

      mr.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      };

      mr.start(100);
      setState("recording");
      setDuration(0);
      setWaveform([]);

      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);

      // Animate waveform
      const drawWave = () => {
        animFrameRef.current = requestAnimationFrame(drawWave);
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const bars = Array.from(data).map((v) => v / 255);
        setWaveform(bars.slice(0, 20));
      };
      drawWave();
    } catch {
      console.error("Mic access denied");
    }
  }, [disabled]);

  const stopRecording = useCallback((send: boolean) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    mediaRecorderRef.current?.stop();
    setState(send ? "preview" : "idle");
    if (!send) {
      setWaveform([]);
      setDuration(0);
      onCancel?.();
    }
    setDragDelta({ x: 0, y: 0 });
    setCancelHint(false);
    setLockHint(false);
  }, [onCancel]);

  // Pointer events for hold-drag behavior
  const handlePointerDown = (e: React.PointerEvent) => {
    startPosRef.current = { x: e.clientX, y: e.clientY };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startRecording();
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (state !== "recording") return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    setDragDelta({ x: dx, y: dy });
    setCancelHint(dx < CANCEL_THRESHOLD / 2);
    setLockHint(dy < LOCK_THRESHOLD / 2);

    if (dx < CANCEL_THRESHOLD) { stopRecording(false); return; }
    if (dy < LOCK_THRESHOLD) {
      setState("locked");
      setDragDelta({ x: 0, y: 0 });
    }
  };

  const handlePointerUp = () => {
    if (state === "recording") stopRecording(false);
    // If locked: stay locked, user taps send
  };

  const handleSendLocked = () => {
    stopRecording(true);
  };

  const handleDiscardLocked = () => {
    stopRecording(false);
  };

  // Preview send
  useEffect(() => {
    if (state !== "preview" || !audioBlob || sentPreviewBlobRef.current === audioBlob) return;
    sentPreviewBlobRef.current = audioBlob;
    onSend(audioBlob, duration);
    queueMicrotask(() => {
      setAudioBlob(null);
      setAudioUrl(null);
      setState("idle");
      setDuration(0);
      setWaveform([]);
      sentPreviewBlobRef.current = null;
    });
  }, [state, audioBlob, duration, onSend]);

  const fmt = (s: number) => `${Math.floor(s / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  if (state === "idle") {
    return (
      <button
        ref={buttonRef}
        disabled={disabled}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-full bg-[#2A9FD6] text-white shadow transition hover:bg-[#238fc1] active:scale-95 disabled:opacity-50"
        title="Hold to record"
        style={{ touchAction: "none", userSelect: "none" }}
      >
        <Mic size={18} />
      </button>
    );
  }

  if (state === "locked") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-4 py-2 shadow-md">
        <button onClick={handleDiscardLocked} className="flex h-8 w-8 items-center justify-center rounded-full text-[#EF4444] hover:bg-red-50">
          <Trash2 size={16} />
        </button>
        <div className="flex flex-1 items-center gap-2">
          <span className="animate-pulse text-sm font-bold text-[#EF4444]">● {fmt(duration)}</span>
          <div className="flex flex-1 items-end gap-[2px] overflow-hidden">
            {waveform.map((h, i) => (
              <div key={i} className="w-1 rounded-full bg-[#2A9FD6] transition-all" style={{ height: `${Math.max(4, h * 28)}px` }} />
            ))}
          </div>
        </div>
        <button onClick={handleSendLocked} className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2A9FD6] text-white hover:bg-[#238fc1]">
          <Send size={14} />
        </button>
      </div>
    );
  }

  // Recording state
  return (
    <div className="flex items-center gap-2 rounded-2xl border border-[#E5E7EB] bg-white px-3 py-2 shadow-md">
      {/* Cancel slide indicator */}
      <div className={`flex items-center gap-1 text-xs font-medium transition-opacity ${cancelHint ? "opacity-100 text-[#EF4444]" : "opacity-40 text-[#6B7280]"}`}>
        <X size={12} />
        <span>Cancel</span>
      </div>

      {/* Waveform + timer */}
      <div className="flex flex-1 items-center justify-center gap-[2px]">
        <span className="animate-pulse text-xs font-bold text-[#EF4444]">●</span>
        <span className="ml-1 text-xs font-mono text-[#374151]">{fmt(duration)}</span>
        <div className="ml-2 flex items-end gap-[2px]">
          {waveform.map((h, i) => (
            <div key={i} className="w-[3px] rounded-full bg-[#2A9FD6] transition-all duration-75" style={{ height: `${Math.max(3, h * 24)}px` }} />
          ))}
        </div>
      </div>

      {/* Lock slide indicator */}
      <div className={`flex flex-col items-center gap-0.5 text-xs font-medium transition-opacity ${lockHint ? "opacity-100 text-[#2A9FD6]" : "opacity-40 text-[#6B7280]"}`}>
        <Lock size={12} />
        <span>Lock</span>
      </div>

      {/* Mic button (draggable) */}
      <button
        ref={buttonRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="flex h-10 w-10 cursor-pointer select-none items-center justify-center rounded-full bg-[#EF4444] text-white shadow"
        style={{ touchAction: "none", transform: `translate(${Math.max(-80, dragDelta.x)}px, ${Math.max(-60, dragDelta.y)}px)`, userSelect: "none" }}
      >
        <Mic size={18} />
      </button>
    </div>
  );
}
