"use client";
/**
 * Floating bar wrapper — applies shadow, glass blur, and translateZ lift.
 * Apply to: stories bar, main profile bar, chat list bar, 
 *           conversation bar, shared content bar.
 */
import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FloatingBarProps {
  children: ReactNode;
  className?: string;
  /** Visual variant */
  variant?: "default" | "glass" | "solid";
  /** Position hint (for rounded corner style) */
  position?: "top" | "bottom" | "side" | "free";
}

const SHADOW = "shadow-[0_4px_24px_-2px_rgba(0,0,0,0.10),0_2px_8px_-2px_rgba(0,0,0,0.06)]";
const GLASS  = "backdrop-blur-md bg-white/80 border border-white/60";
const SOLID  = "bg-white border border-[#E5E7EB]/80";

export default function FloatingBar({ children, className, variant = "solid", position = "free" }: FloatingBarProps) {
  const base = variant === "glass" ? GLASS : SOLID;
  const radius = position === "top" ? "rounded-b-2xl rounded-t-none" : position === "bottom" ? "rounded-t-2xl rounded-b-none" : "rounded-2xl";

  return (
    <div
      className={cn(base, SHADOW, radius, "transition-shadow duration-200 hover:shadow-[0_8px_32px_-4px_rgba(0,0,0,0.13)]", className)}
      style={{ transform: "translateZ(0)", willChange: "transform" }}
    >
      {children}
    </div>
  );
}
