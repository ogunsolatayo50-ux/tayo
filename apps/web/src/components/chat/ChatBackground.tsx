"use client";
/**
 * Chat background customization — custom image upload only.
 * Drag-and-drop + preview + per-chat setting.
 */
import { useCallback, useRef, useState } from "react";
import { ImageIcon, Upload, X } from "lucide-react";

interface ChatBackgroundProps {
  chatId: string;
  currentBg?: string;
  onSave: (imageUrl: string | null) => void;
  onClose: () => void;
}

export default function ChatBackground({ chatId, currentBg, onSave, onClose }: ChatBackgroundProps) {
  const [preview, setPreview] = useState<string | null>(currentBg ?? null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadFile = (file: File) => {
    if (!file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, []);

  const handleSave = async () => {
    if (!preview) { onSave(null); onClose(); return; }
    setUploading(true);
    // In production: upload to media endpoint and get a CDN URL
    // For now: store data URL in settings
    setTimeout(() => {
      onSave(preview);
      setUploading(false);
      onClose();
    }, 500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-6 py-4">
          <h2 className="text-lg font-bold text-[#1F2937]">Chat Background</h2>
          <button onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full text-[#9CA3AF] hover:bg-[#F3F4F6]">
            <X size={18} />
          </button>
        </div>

        <div className="p-6">
          {/* Drop zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => inputRef.current?.click()}
            className={`relative flex h-64 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition ${isDragging ? "border-[#2A9FD6] bg-[#EFF9FF]" : "border-[#D1D5DB] bg-[#F9FAFB] hover:border-[#2A9FD6]"}`}
          >
            {preview ? (
              <>
                <img src={preview} alt="Preview" className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-0 bg-black/20" />
                <div className="relative flex flex-col items-center gap-2 text-white">
                  <Upload size={28} />
                  <span className="text-sm font-medium">Click to change</span>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF9FF]">
                  <ImageIcon size={28} className="text-[#2A9FD6]" />
                </div>
                <div>
                  <p className="font-semibold text-[#374151]">Drop image here</p>
                  <p className="text-sm text-[#9CA3AF]">or click to browse</p>
                </div>
                <p className="text-xs text-[#D1D5DB]">PNG, JPG, WEBP up to 10MB</p>
              </div>
            )}
            <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadFile(f); }} />
          </div>

          {/* Actions */}
          <div className="mt-4 flex gap-3">
            {preview && (
              <button onClick={() => setPreview(null)} className="flex-1 rounded-xl border border-[#E5E7EB] py-3 text-sm font-semibold text-[#374151] hover:bg-[#F9FAFB]">
                Remove
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={uploading}
              className="flex-1 rounded-xl bg-[#2A9FD6] py-3 text-sm font-semibold text-white hover:bg-[#238fc1] disabled:opacity-50"
            >
              {uploading ? "Saving…" : "Save Background"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
