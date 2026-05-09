"use client";
/** Voice message playback with waveform visualization */
import { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

interface VoiceMessagePlayerProps {
  src: string;
  duration?: number;
  isMine?: boolean;
}

export default function VoiceMessagePlayer({ src, duration = 0, isMine }: VoiceMessagePlayerProps) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(duration);
  const [waveformBars] = useState(() =>
    Array.from({ length: 30 }, () => 0.15 + Math.random() * 0.85)
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(src);
    audioRef.current = audio;
    audio.onloadedmetadata = () => setTotalDuration(audio.duration);
    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    };
    audio.onended = () => { setPlaying(false); setProgress(0); setCurrentTime(0); };
    return () => { audio.pause(); audio.src = ""; };
  }, [src]);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setPlaying(!playing);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = ratio * audioRef.current.duration;
  };

  const fmt = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, "0")}:${Math.floor(s % 60).toString().padStart(2, "0")}`;

  const accent = isMine ? "#FFFFFF" : "#2A9FD6";
  const trackBg = isMine ? "rgba(255,255,255,0.3)" : "#D1E9F5";
  const trackFill = isMine ? "rgba(255,255,255,0.9)" : "#2A9FD6";
  const textColor = isMine ? "rgba(255,255,255,0.8)" : "#6B7280";

  return (
    <div className="flex items-center gap-3 min-w-[200px] max-w-[280px]">
      <button
        onClick={toggle}
        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full"
        style={{ background: accent, opacity: 0.9 }}
      >
        {playing
          ? <Pause size={16} className={isMine ? "text-[#2A9FD6]" : "text-white"} />
          : <Play  size={16} className={isMine ? "text-[#2A9FD6]" : "text-white"} />
        }
      </button>

      <div className="flex flex-1 flex-col gap-1">
        {/* Waveform */}
        <div className="flex cursor-pointer items-end gap-[2px] h-7" onClick={handleSeek}>
          {waveformBars.map((h, i) => {
            const filled = i / waveformBars.length <= progress;
            return (
              <div
                key={i}
                className="flex-1 rounded-full transition-all duration-75"
                style={{
                  height: `${h * 100}%`,
                  background: filled ? trackFill : trackBg,
                }}
              />
            );
          })}
        </div>
        {/* Time */}
        <span className="text-[10px]" style={{ color: textColor }}>
          {playing ? fmt(currentTime) : fmt(totalDuration)}
        </span>
      </div>
    </div>
  );
}
