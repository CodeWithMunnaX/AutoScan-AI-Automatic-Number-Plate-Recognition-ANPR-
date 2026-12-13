"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, X } from "lucide-react";

export default function CameraCapture({ onCapture, onClose }: { onCapture: (f: File) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<"environment" | "user">("environment");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        stream = s;
        if (video.current) video.current.srcObject = s;
      })
      .catch(() => setError("Camera not available. Allow camera access or upload a photo instead."));
    if (!navigator.mediaDevices) setError("This browser has no camera access. Upload a photo instead.");
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, [facing]);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    canvas.toBlob((b) => b && onCapture(new File([b], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.92);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4" role="dialog" aria-label="Camera">
      <div className="w-full max-w-2xl overflow-hidden rounded-md bg-white">
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <span className="text-sm font-medium">Camera</span>
          <button onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="relative aspect-video bg-black">
          {error ? (
            <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">{error}</p>
          ) : (
            <>
              <video ref={video} autoPlay playsInline muted className="h-full w-full object-contain" />
              {/* framing guide: hold the plate roughly inside this box */}
              <div className="pointer-events-none absolute left-1/2 top-1/2 h-[22%] w-[46%] -translate-x-1/2 -translate-y-1/2 rounded border-2 border-dashed border-signal" />
            </>
          )}
        </div>
        <div className="flex items-center justify-between px-4 py-3">
          <button className="btn-line" onClick={() => setFacing(facing === "user" ? "environment" : "user")}>
            <RotateCcw size={15} /> Flip
          </button>
          <button className="btn-dark" onClick={capture} disabled={!!error}>
            <Camera size={15} /> Take photo
          </button>
        </div>
      </div>
    </div>
  );
}
