"use client";
import dynamic from "next/dynamic";
import FloatingBar from "../layout/FloatingBar";

const StoriesDock = dynamic(() => import("./StoriesDock"), { ssr: false });

export default function StoriesDockWrapper() {
  return (
    <FloatingBar position="top" className="mx-4 mt-3 overflow-hidden">
      <StoriesDock />
    </FloatingBar>
  );
}
