import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  X
} from 'lucide-react';

export type CameraCaptureMode = 'BARCODE' | 'CAN_BOTTOM';

interface CameraCaptureModalProps {
  mode: CameraCaptureMode;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
  onBarcodeDetected?: (barcode: string) => void;
  onSelectFromAlbum: () => void;
}

interface BarcodeDetectorLike {
  detect: (
    source: HTMLVideoElement
  ) => Promise<Array<{ rawValue?: string; format?: string }>>;
}

interface WindowWithExtensions extends Window {
  BarcodeDetector?: new (options?: {
    formats?: string[];
  }) => BarcodeDetectorLike;
  wx?: {
    scanCode?: (options: {
      onlyFromCamera?: boolean;
      scanType?: string[];
      success?: (res: { result?: string }) => void;
    }) => void;
  };
  __wxjs_environment?: string;
}

export const CameraCaptureModal: React.FC<CameraCaptureModalProps> = ({
  mode,
  onClose,
  onCaptureFile,
  onBarcodeDetected,
  onSelectFromAlbum
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>(
    'environment'
  );
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(true);
  const [hasActiveStream, setHasActiveStream] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isCapturingFrame, setIsCapturingFrame] = useState<boolean>(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setHasActiveStream(false);
  }, []);

  const startCameraStream = useCallback(
    async (preferredFacing: 'environment' | 'user') => {
      stopCameraStream();
      setIsStartingCamera(true);
      setCameraError(null);

      // 若处于微信小程序环境且为条码扫描，优先支持微信原生 scanCode 桥接
      const win = window as unknown as WindowWithExtensions;
      if (mode === 'BARCODE' && win.wx?.scanCode && onBarcodeDetected) {
        try {
          win.wx.scanCode({
            onlyFromCamera: false,
            scanType: ['barCode'],
            success: (res) => {
              const digits = (res?.result || '').replace(/\D/g, '');
              if (digits.length >= 8 && digits.length <= 14) {
                onBarcodeDetected(digits);
                onClose();
              }
            }
          });
        } catch {
          // 忽略并降级至 WebRTC 摄像头取景
        }
      }

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setIsStartingCamera(false);
        setCameraError(
          '当前环境暂不支持直接调用摄像头，请点击下方「从相册/本地选图」上传照片。'
        );
        return;
      }

      try {
        let mediaStream: MediaStream;
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: preferredFacing },
              width: { ideal: 1280 },
              height: { ideal: 720 }
            },
            audio: false
          });
        } catch {
          // MacBook 等桌面端若不支持 facingMode 约束，自动回退至默认摄像头
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
        }

        streamRef.current = mediaStream;
        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
          await videoRef.current.play().catch(() => {
            // 忽略自动播放小幅延迟
          });
        }
        setHasActiveStream(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('notallowed')
        ) {
          setCameraError(
            '浏览器摄像头权限未开启。请在地址栏允许摄像头访问后点击「重试」，或直接从相册/本地选择图片。'
          );
        } else {
          setCameraError(
            '未能检测到可用摄像头或设备正被占用，您可直接从相册/本地选择照片进行识别。'
          );
        }
      } finally {
        setIsStartingCamera(false);
      }
    },
    [mode, onBarcodeDetected, onClose, stopCameraStream]
  );

  useEffect(() => {
    void startCameraStream(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [facingMode, startCameraStream, stopCameraStream]);

  // 当处于 BARCODE 模式且摄像头已开启时，若浏览器支持原生 BarcodeDetector，则每 350ms 自动实时扫描视频流
  useEffect(() => {
    if (mode !== 'BARCODE' || !hasActiveStream || !onBarcodeDetected) return;
    const win = window as unknown as WindowWithExtensions;
    if (!win.BarcodeDetector) return;

    let detector: BarcodeDetectorLike | null = null;
    try {
      detector = new win.BarcodeDetector({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']
      });
    } catch {
      return;
    }

    let cancelled = false;
    const intervalId = window.setInterval(async () => {
      if (
        cancelled ||
        !detector ||
        !videoRef.current ||
        videoRef.current.readyState < 2
      ) {
        return;
      }
      try {
        const results = await detector.detect(videoRef.current);
        if (cancelled || !Array.isArray(results) || results.length === 0) return;
        for (const item of results) {
          const digits = (item.rawValue || '').replace(/\D/g, '');
          if (digits.length >= 8 && digits.length <= 14) {
            cancelled = true;
            stopCameraStream();
            onBarcodeDetected(digits);
            onClose();
            break;
          }
        }
      } catch {
        // 忽略单帧检测异常
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [mode, hasActiveStream, onBarcodeDetected, onClose, stopCameraStream]);

  // 点击快门拍照：将当前视频帧截取为 JPEG File 并交由识别管线处理
  const handleShutterCapture = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !hasActiveStream || isCapturingFrame) return;

    setIsCapturingFrame(true);
    try {
      const width = videoEl.videoWidth || 1280;
      const height = videoEl.videoHeight || 720;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('无法创建取景画布');
      }
      ctx.drawImage(videoEl, 0, 0, width, height);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
      );
      if (!blob) {
        throw new Error('拍摄画面生成失败');
      }

      const fileName =
        mode === 'BARCODE'
          ? `barcode_capture_${Date.now()}.jpg`
          : `can_bottom_capture_${Date.now()}.jpg`;
      const capturedFile = new File([blob], fileName, { type: 'image/jpeg' });

      stopCameraStream();
      onClose();
      onCaptureFile(capturedFile);
    } catch {
      setCameraError('抓拍画面失败，请重试或直接从本地/相册选择图片。');
      setIsCapturingFrame(false);
    }
  };

  const handleToggleFacingMode = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  return (
    <div
      data-testid="camera-capture-modal"
      data-capture-mode={mode}
      className="spec-overlay"
      onClick={() => {
        stopCameraStream();
        onClose();
      }}
    >
      <div
        className="spec-sheet !max-w-[460px] space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部标题栏 */}
        <div className="flex items-start justify-between gap-2 border-b border-[var(--line)] pb-3">
          <div className="flex items-center gap-2">
            {mode === 'BARCODE' ? (
              <Barcode
                className="w-4 h-4 text-[var(--brand)] shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Camera
                className="w-4 h-4 text-[var(--brand)] shrink-0"
                aria-hidden="true"
              />
            )}
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                {mode === 'BARCODE'
                  ? '扫码识别包装条形码'
                  : '拍罐底识别批号与保质期'}
              </h2>
              <p className="text-[12px] text-[var(--muted)] mt-0.5">
                {mode === 'BARCODE'
                  ? '将罐身条形码对准取景框，支持实时感应或拍照识别'
                  : '将奶粉罐底喷码对准取景框，自动提取批次号与保质期'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-camera-modal-btn"
            aria-label="关闭摄像头窗口"
            onClick={() => {
              stopCameraStream();
              onClose();
            }}
            className="p-1.5 rounded-[var(--r-sm)] text-[var(--muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 实时视频取景框区域 */}
        <div
          data-testid="camera-viewfinder-box"
          className="relative w-full aspect-[4/3] rounded-[var(--r-md)] overflow-hidden bg-[#161D19] border border-[var(--line)] flex items-center justify-center"
        >
          <video
            ref={videoRef}
            data-testid="camera-live-video"
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover transition-opacity duration-200 ${
              hasActiveStream ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* 镜头切换按钮（右上角悬浮） */}
          {hasActiveStream && (
            <button
              type="button"
              data-testid="camera-switch-facing-btn"
              onClick={handleToggleFacingMode}
              className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/55 text-white text-[12px] hover:bg-black/75 transition-colors cursor-pointer backdrop-blur-xs"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>切换镜头</span>
            </button>
          )}

          {/* 对焦引导框覆盖层 */}
          {hasActiveStream && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-5"
            >
              {mode === 'BARCODE' ? (
                <div className="w-[82%] h-[46%] rounded-[12px] border-2 border-[#7CE3B3]/90 shadow-[0_0_0_9999px_rgba(15,23,19,0.38)] relative flex items-center justify-center">
                  <div className="w-[90%] h-[2px] bg-[#4ADE80] shadow-[0_0_8px_#4ADE80] animate-pulse" />
                </div>
              ) : (
                <div className="w-[80%] h-[62%] rounded-[18px] border-2 border-dashed border-[#7CE3B3]/90 shadow-[0_0_0_9999px_rgba(15,23,19,0.38)] flex items-center justify-center">
                  <span className="px-2.5 py-1 rounded-full bg-black/50 text-white/90 text-[11px]">
                    请将罐底多行喷码置于框内
                  </span>
                </div>
              )}
              <span className="mt-2.5 px-2.5 py-0.5 rounded-full bg-black/55 text-white/95 text-[11px]">
                {mode === 'BARCODE'
                  ? '对准 8-14 位商品条形码，保持画面清晰'
                  : '避开金属反光，确保数字与字母清晰可辨'}
              </span>
            </div>
          )}

          {/* 启动中状态 */}
          {isStartingCamera && (
            <div
              data-testid="camera-starting-indicator"
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/90 bg-[#161D19] px-4 text-center"
            >
              <Loader2
                className="w-6 h-6 animate-spin text-[#7CE3B3]"
                aria-hidden="true"
              />
              <span className="text-[13px]">正在调用设备摄像头...</span>
            </div>
          )}

          {/* 摄像头未授权或不可用时的友好兜底引导 */}
          {!isStartingCamera && !hasActiveStream && cameraError && (
            <div
              data-testid="camera-fallback-notice"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#1B241F] px-5 text-center text-white/90"
            >
              <Camera
                className="w-7 h-7 text-[#9CAEA4]"
                aria-hidden="true"
              />
              <p className="text-[12px] leading-relaxed text-[#D5E0DA]">
                {cameraError}
              </p>
              <button
                type="button"
                data-testid="camera-retry-btn"
                onClick={() => void startCameraStream(facingMode)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[12px] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>重新尝试开启摄像头</span>
              </button>
            </div>
          )}
        </div>

        {/* 底部双通道操作栏：主按钮「拍照识别」+ 副按钮「从相册/本地选图」（兼顾 MacBook / 手机 / 微信小程序习惯） */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
          <button
            type="button"
            data-testid="camera-shutter-btn"
            disabled={!hasActiveStream || isCapturingFrame}
            onClick={() => void handleShutterCapture()}
            className={`spec-btn-primary w-full inline-flex items-center justify-center gap-2 ${
              !hasActiveStream || isCapturingFrame
                ? 'opacity-55 cursor-not-allowed'
                : ''
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isCapturingFrame
                ? '正在抓拍识别...'
                : mode === 'BARCODE'
                  ? '拍照识别条码'
                  : '拍照识别罐底'}
            </span>
          </button>

          <button
            type="button"
            data-testid="camera-select-album-btn"
            onClick={() => {
              stopCameraStream();
              onClose();
              onSelectFromAlbum();
            }}
            className="spec-btn-secondary w-full inline-flex items-center justify-center gap-2 !py-2.5 !text-[14px]"
          >
            <ImageIcon
              className="w-4 h-4 shrink-0 text-[var(--brand)]"
              aria-hidden="true"
            />
            <span>从相册 / 本地选图</span>
          </button>
        </div>

        <p className="text-[11px] text-[var(--placeholder)] text-center leading-normal">
          拍摄画面与照片仅用于当次条码或喷码识别，不会上传存储或作其他用途。
        </p>
      </div>
    </div>
  );
};
