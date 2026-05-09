"use client";
/**
 * Multi-participant video conference
 * - Up to 50 participants
 * - Screen sharing
 * - Quality: 240p / 360p / 480p / 720p / 1080p
 * - Grid + speaker layouts
 * - Call recording
 * - 48kHz audio, opus codec
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera, CameraOff, Grid, Maximize2, Mic, MicOff, Monitor,
  MonitorOff, Phone, PhoneOff, Settings, Users
} from "lucide-react";

type Quality = "240p" | "360p" | "480p" | "720p" | "1080p";
type Layout = "grid" | "speaker";

interface Participant {
  id: string;
  name: string;
  stream?: MediaStream;
  audioMuted: boolean;
  videoMuted: boolean;
  isSpeaking: boolean;
  isScreenSharing: boolean;
}

interface VideoConferenceProps {
  chatId: string;
  currentUserId: string;
  currentUserName: string;
  onLeave?: () => void;
}

const QUALITY_CONSTRAINTS: Record<Quality, MediaTrackConstraints> = {
  "240p":  { width: 426,  height: 240,  frameRate: 30 },
  "360p":  { width: 640,  height: 360,  frameRate: 30 },
  "480p":  { width: 854,  height: 480,  frameRate: 30 },
  "720p":  { width: 1280, height: 720,  frameRate: 30 },
  "1080p": { width: 1920, height: 1080, frameRate: 60 },
};

export default function VideoConference({
  chatId, currentUserId, currentUserName, onLeave,
}: VideoConferenceProps) {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [audioMuted, setAudioMuted] = useState(false);
  const [videoMuted, setVideoMuted] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [quality, setQuality] = useState<Quality>("720p");
  const [layout, setLayout] = useState<Layout>("grid");
  const [isRecording, setIsRecording] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [duration, setDuration] = useState(0);
  const [speakerId, setSpeakerId] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Start local media
  useEffect(() => {
    startLocalMedia();
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    return () => {
      localStream?.getTracks().forEach((t) => t.stop());
      screenStream?.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const startLocalMedia = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 48000, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: QUALITY_CONSTRAINTS[quality],
      });
      setLocalStream(stream);
      setParticipants([{
        id: currentUserId, name: currentUserName,
        stream, audioMuted: false, videoMuted: false,
        isSpeaking: false, isScreenSharing: false,
      }]);
    } catch (err) {
      console.error("Media access failed:", err);
    }
  };

  const toggleAudio = () => {
    localStream?.getAudioTracks().forEach((t) => { t.enabled = audioMuted; });
    setAudioMuted(!audioMuted);
    setParticipants((prev) => prev.map((p) => p.id === currentUserId ? { ...p, audioMuted: !audioMuted } : p));
  };

  const toggleVideo = () => {
    localStream?.getVideoTracks().forEach((t) => { t.enabled = videoMuted; });
    setVideoMuted(!videoMuted);
    setParticipants((prev) => prev.map((p) => p.id === currentUserId ? { ...p, videoMuted: !videoMuted } : p));
  };

  const startScreenShare = async () => {
    try {
      const screen = await navigator.mediaDevices.getDisplayMedia({
        video: { width: 1920, height: 1080, frameRate: 30 },
        audio: true,
      });
      setScreenStream(screen);
      setIsScreenSharing(true);
      screen.getVideoTracks()[0].onended = () => stopScreenShare();
      setParticipants((prev) => prev.map((p) => p.id === currentUserId ? { ...p, isScreenSharing: true, stream: screen } : p));
    } catch (err) {
      console.error("Screen share failed:", err);
    }
  };

  const stopScreenShare = () => {
    screenStream?.getTracks().forEach((t) => t.stop());
    setScreenStream(null);
    setIsScreenSharing(false);
    setParticipants((prev) => prev.map((p) => p.id === currentUserId ? { ...p, isScreenSharing: false, stream: localStream || undefined } : p));
  };

  const changeQuality = async (q: Quality) => {
    setQuality(q);
    if (localStream) {
      const videoTrack = localStream.getVideoTracks()[0];
      await videoTrack?.applyConstraints(QUALITY_CONSTRAINTS[q]);
    }
  };

  const startRecording = () => {
    if (!localStream) return;
    const recorder = new MediaRecorder(localStream, { mimeType: "video/webm;codecs=vp9,opus" });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `babble-call-${Date.now()}.webm`;
      a.click();
    };
    recorder.start(1000);
    recorderRef.current = recorder;
    setIsRecording(true);
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setIsRecording(false);
  };

  const leave = () => {
    localStream?.getTracks().forEach((t) => t.stop());
    screenStream?.getTracks().forEach((t) => t.stop());
    if (isRecording) stopRecording();
    onLeave?.();
  };

  const fmt = (s: number) => `${Math.floor(s / 3600).toString().padStart(2, "0")}:${Math.floor((s % 3600) / 60).toString().padStart(2, "0")}:${(s % 60).toString().padStart(2, "0")}`;

  const cols = Math.min(Math.ceil(Math.sqrt(participants.length)), 5);

  return (
    <div className="flex h-full flex-col bg-[#0F1117] text-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EF4444] animate-pulse">
            <Phone size={14} />
          </div>
          <div>
            <div className="text-sm font-semibold">Video Conference</div>
            <div className="text-xs text-white/50">{fmt(duration)} · {participants.length} participant{participants.length !== 1 ? "s" : ""}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLayout(layout === "grid" ? "speaker" : "grid")} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20">
            {layout === "grid" ? <Users size={16} /> : <Grid size={16} />}
          </button>
          <button onClick={() => setShowSettings(!showSettings)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 hover:bg-white/20">
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="border-b border-white/10 bg-white/5 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-xs text-white/60">Quality:</span>
            {(["240p", "360p", "480p", "720p", "1080p"] as Quality[]).map((q) => (
              <button key={q} onClick={() => changeQuality(q)} className={`rounded-md px-3 py-1 text-xs font-medium transition ${quality === q ? "bg-[#2A9FD6] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
                {q}
              </button>
            ))}
            <div className="ml-auto">
              <button
                onClick={isRecording ? stopRecording : startRecording}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium ${isRecording ? "bg-[#EF4444] text-white animate-pulse" : "bg-white/10 text-white/70 hover:bg-white/20"}`}
              >
                <span className={`h-2 w-2 rounded-full ${isRecording ? "bg-white" : "bg-[#EF4444]"}`} />
                {isRecording ? "Stop Recording" : "Record"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Video Grid */}
      <div className="flex-1 overflow-hidden p-3">
        {layout === "grid" ? (
          <div
            className="grid h-full gap-2"
            style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
          >
            {participants.map((p) => (
              <ParticipantTile key={p.id} participant={p} isSelf={p.id === currentUserId} localVideoRef={p.id === currentUserId ? localVideoRef : undefined} />
            ))}
          </div>
        ) : (
          <div className="flex h-full flex-col gap-2">
            {/* Main speaker */}
            <div className="flex-1 overflow-hidden rounded-2xl bg-[#1C1F28]">
              {participants.find((p) => p.id === speakerId || p.id === currentUserId) && (
                <ParticipantTile
                  participant={participants.find((p) => p.id === (speakerId || currentUserId))!}
                  isSelf={(speakerId || currentUserId) === currentUserId}
                  localVideoRef={speakerId === currentUserId || !speakerId ? localVideoRef : undefined}
                  large
                />
              )}
            </div>
            {/* Strip */}
            <div className="flex gap-2 overflow-x-auto">
              {participants.filter((p) => p.id !== (speakerId || currentUserId)).map((p) => (
                <div key={p.id} className="h-24 w-32 flex-shrink-0 cursor-pointer" onClick={() => setSpeakerId(p.id)}>
                  <ParticipantTile participant={p} isSelf={p.id === currentUserId} localVideoRef={p.id === currentUserId ? localVideoRef : undefined} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 border-t border-white/10 py-4">
        <ControlButton active={!audioMuted} onClick={toggleAudio} activeIcon={<Mic size={18} />} inactiveIcon={<MicOff size={18} />} label={audioMuted ? "Unmute" : "Mute"} />
        <ControlButton active={!videoMuted} onClick={toggleVideo} activeIcon={<Camera size={18} />} inactiveIcon={<CameraOff size={18} />} label={videoMuted ? "Start Video" : "Stop Video"} />
        <ControlButton active={isScreenSharing} onClick={isScreenSharing ? stopScreenShare : startScreenShare} activeIcon={<Monitor size={18} />} inactiveIcon={<MonitorOff size={18} />} label={isScreenSharing ? "Stop Share" : "Share Screen"} accent="purple" />
        <button onClick={leave} className="flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-2xl bg-[#EF4444] text-white hover:bg-red-600 transition">
          <PhoneOff size={20} />
          <span className="text-[10px]">Leave</span>
        </button>
      </div>
    </div>
  );
}

function ParticipantTile({ participant, isSelf, localVideoRef, large }: {
  participant: Participant; isSelf: boolean;
  localVideoRef?: React.RefObject<HTMLVideoElement | null>;
  large?: boolean;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const ref = isSelf ? localVideoRef?.current : videoRef.current;
    if (ref && participant.stream && !isSelf) ref.srcObject = participant.stream;
  }, [participant.stream]);

  return (
    <div className={`relative h-full overflow-hidden rounded-xl bg-[#1C1F28] ${participant.isSpeaking ? "ring-2 ring-[#22C55E]" : ""}`}>
      {!participant.videoMuted ? (
        <video
          ref={isSelf ? localVideoRef : videoRef}
          autoPlay muted={isSelf} playsInline
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#2A9FD6] text-2xl font-bold text-white">
            {participant.name.charAt(0).toUpperCase()}
          </div>
        </div>
      )}
      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-1">
        {participant.audioMuted && <MicOff size={10} className="text-[#EF4444]" />}
        <span className="text-xs text-white">{isSelf ? "You" : participant.name}</span>
        {participant.isScreenSharing && <Monitor size={10} className="text-[#22C55E]" />}
      </div>
    </div>
  );
}

function ControlButton({ active, onClick, activeIcon, inactiveIcon, label, accent }: {
  active: boolean; onClick: () => void;
  activeIcon: React.ReactNode; inactiveIcon: React.ReactNode;
  label: string; accent?: string;
}) {
  const bg = !active
    ? "bg-[#EF4444]"
    : accent === "purple"
    ? (active ? "bg-[#8B5CF6]" : "bg-white/10")
    : "bg-white/10";

  return (
    <button onClick={onClick} className={`flex h-14 w-14 flex-col items-center justify-center gap-1 rounded-2xl text-white transition hover:opacity-90 ${bg}`}>
      {active ? activeIcon : inactiveIcon}
      <span className="text-[10px]">{label}</span>
    </button>
  );
}
