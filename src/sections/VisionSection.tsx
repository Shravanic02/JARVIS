import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Copy, Eye, FileText, Loader2, ScanFace, Upload } from 'lucide-react';
import { analyzeVisionImage } from '../services/apiService';

interface VisionSectionProps {
  onToast: (type: 'info' | 'success' | 'error', message: string) => void;
}

export function VisionSection({ onToast }: VisionSectionProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [analysis, setAnalysis] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      onToast('error', 'Camera permission denied or no webcam available. You can upload an image instead.');
    }
  };

  const captureFrame = (): string | null => {
    if (!videoRef.current || !canvasRef.current) return capturedDataUrl;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedDataUrl(dataUrl);
    return dataUrl;
  };

  const runAnalysis = async (mode: 'describe' | 'objects_faces' | 'ocr' | 'custom') => {
    let dataUrl = capturedDataUrl;
    if (cameraActive) {
      dataUrl = captureFrame();
    }
    if (!dataUrl) {
      onToast('info', 'Enable the camera or upload an image first.');
      return;
    }

    const [meta, base64] = dataUrl.split(',');
    const mimeMatch = meta?.match(/data:(.*?);/);
    const mimeType = mimeMatch?.[1] || 'image/jpeg';

    setIsAnalyzing(true);
    try {
      const result = await analyzeVisionImage(base64, mimeType, mode, customPrompt);
      setAnalysis(result);
    } catch (err) {
      onToast('error', err instanceof Error ? err.message : 'Vision analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUploadImage = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCapturedDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <section className="lg:col-span-7 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Computer Vision & OCR</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Camera stays off until you grant permission. Capture frames for scene description, face/object listing, or OCR.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cameraActive ? (
              <button
                type="button"
                onClick={stopCamera}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 cursor-pointer whitespace-nowrap"
              >
                <CameraOff className="w-4 h-4" />
                Disable Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={startCamera}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer whitespace-nowrap"
              >
                <Camera className="w-4 h-4" />
                Enable Camera
              </button>
            )}

            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/40 cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              Upload Image
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  handleUploadImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="relative aspect-video w-full bg-[#05080D] border border-sky-400/15 rounded-xl overflow-hidden flex items-center justify-center">
          {cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : capturedDataUrl ? (
            <img
              src={capturedDataUrl}
              alt="Captured visual input"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="text-center space-y-2 p-6">
              <Camera className="w-8 h-8 text-slate-500 mx-auto" />
              <p className="text-sm text-slate-400">
                Camera inactive. Click "Enable Camera" or upload an image to analyze.
              </p>
            </div>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        <div className="flex flex-wrap gap-2.5">
          {cameraActive && (
            <button
              type="button"
              onClick={captureFrame}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/25 text-slate-200 hover:border-cyan-400/50 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              Capture Snapshot
            </button>
          )}
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => runAnalysis('describe')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-400 text-slate-950 hover:bg-cyan-300 disabled:opacity-50 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            Describe Scene
          </button>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => runAnalysis('objects_faces')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 disabled:opacity-50 cursor-pointer"
          >
            <ScanFace className="w-3.5 h-3.5" />
            Detect Faces & Objects
          </button>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={() => runAnalysis('ocr')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-medium bg-[#0F1722] border border-sky-400/20 text-slate-200 hover:border-cyan-400/50 disabled:opacity-50 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Run OCR
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (customPrompt.trim()) runAnalysis('custom');
          }}
          className="flex gap-2.5"
        >
          <input
            type="text"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Ask a custom visual question about the image..."
            className="flex-1 bg-[#05080D] border border-sky-400/20 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
          />
          <button
            type="submit"
            disabled={isAnalyzing || !customPrompt.trim()}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#0F1722] border border-sky-400/25 text-cyan-200 hover:border-cyan-400 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            Ask Vision
          </button>
        </form>
      </section>

      <section className="lg:col-span-5 bg-[#0A1018] border border-sky-400/15 rounded-2xl p-6 flex flex-col space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-sky-400/10">
          <h3 className="text-sm font-semibold text-slate-100">Vision & OCR Output</h3>
          {analysis && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(analysis);
                onToast('success', 'Copied analysis to clipboard.');
              }}
              className="inline-flex items-center gap-1.5 text-xs text-cyan-300 hover:text-cyan-200 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy Text
            </button>
          )}
        </div>

        {isAnalyzing ? (
          <div className="flex-1 flex flex-col items-center justify-center py-12 text-slate-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
            <span className="text-xs">Analyzing visual frame...</span>
          </div>
        ) : analysis ? (
          <div className="flex-1 overflow-y-auto whitespace-pre-wrap text-sm text-slate-200 leading-relaxed">
            {analysis}
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center py-12 text-center text-sm text-slate-400">
            Capture or upload an image and select an analysis mode to inspect objects, faces, or OCR text.
          </div>
        )}
      </section>
    </div>
  );
}
