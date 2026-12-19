"use client";

import Image from "next/image";
import { ArrowUpRight, Expand, Minus, Plus, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from "react";

type ProjectImagePreviewProps = {
  title: string;
  imageSrc: string;
  imageAlt: string;
  imageWidth?: number;
  imageHeight?: number;
  websiteUrl?: string;
};

const DEFAULT_IMAGE_WIDTH = 1600;
const DEFAULT_IMAGE_HEIGHT = 900;

export function ProjectImagePreview({
  title,
  imageSrc,
  imageAlt,
  imageWidth = DEFAULT_IMAGE_WIDTH,
  imageHeight = DEFAULT_IMAGE_HEIGHT,
  websiteUrl,
}: ProjectImagePreviewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{ pointerX: number; pointerY: number; originX: number; originY: number } | null>(null);
  const scrollLockRef = useRef<{
    bodyOverflow: string;
    documentOverflow: string;
    bodyPaddingRight: string;
    scrollY: number;
  } | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState({ width: imageWidth, height: imageHeight });

  const lockBackgroundScroll = () => {
    if (scrollLockRef.current) return;
    scrollLockRef.current = {
      bodyOverflow: document.body.style.overflow,
      documentOverflow: document.documentElement.style.overflow,
      bodyPaddingRight: document.body.style.paddingRight,
      scrollY: window.scrollY,
    };
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `calc(${scrollLockRef.current.bodyPaddingRight || "0px"} + ${scrollbarWidth}px)`;
    }
  };

  const unlockBackgroundScroll = () => {
    const previous = scrollLockRef.current;
    if (!previous) return;
    document.body.style.overflow = previous.bodyOverflow;
    document.documentElement.style.overflow = previous.documentOverflow;
    document.body.style.paddingRight = previous.bodyPaddingRight;
    scrollLockRef.current = null;
    window.scrollTo(0, previous.scrollY);
  };

  useEffect(() => () => unlockBackgroundScroll(), []);

  const openPreview = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    lockBackgroundScroll();
    try {
      dialog.showModal();
    } catch (error) {
      unlockBackgroundScroll();
      throw error;
    }
  };

  const closePreview = () => {
    dialogRef.current?.close();
  };

  const closeDialog = () => {
    unlockBackgroundScroll();
    setIsFullscreen(false);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    triggerRef.current?.focus();
  };

  const adjustZoom = (change: number) => {
    const next = Math.min(4, Math.max(1, Number((zoom + change).toFixed(2))));
    setZoom(next);
    if (next === 1) setOffset({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    setOffset({
      x: dragRef.current.originX + event.clientX - dragRef.current.pointerX,
      y: dragRef.current.originY + event.clientY - dragRef.current.pointerY,
    });
  };

  const stopPan = () => {
    dragRef.current = null;
  };

  const handleWheel = (event: WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    adjustZoom(event.deltaY < 0 ? 0.15 : -0.15);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openPreview}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-[#175cff] transition-colors hover:text-[#073fd4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#175cff]"
        aria-haspopup="dialog"
        aria-label={`View details for ${title}`}
      >
        View details <ArrowUpRight size={16} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="project-preview-title"
        onClose={closeDialog}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePreview();
        }}
        className={
          isFullscreen
            ? "m-0 h-[100dvh] w-screen max-h-none max-w-none overflow-hidden rounded-none border-0 bg-slate-950 p-0 text-white shadow-none backdrop:bg-slate-950/95"
            : "m-auto max-h-[calc(100dvh-24px)] w-[min(96vw,1280px)] max-w-none overflow-y-auto rounded-2xl border border-slate-200 bg-white p-0 text-[#102a43] shadow-2xl backdrop:bg-slate-950/75 max-[639px]:w-[calc(100vw-24px)] max-[639px]:rounded-xl"
        }
      >
        {isFullscreen ? (
          <div className="flex h-full min-h-0 flex-col">
            <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 border-b border-white/15 px-3 py-2 sm:px-5">
              <h2 id="project-preview-title" className="min-w-0 flex-1 truncate text-sm font-extrabold sm:text-base">
                {title}
              </h2>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button type="button" onClick={() => adjustZoom(-0.25)} aria-label="Zoom out" disabled={zoom <= 1} className="grid size-10 place-items-center rounded-lg text-white hover:bg-white/10 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                  <Minus size={18} aria-hidden="true" />
                </button>
                <label className="flex items-center gap-2 text-xs font-semibold text-white/75">
                  <span className="sr-only">Image zoom</span>
                  <input aria-label="Image zoom" type="range" min="1" max="4" step="0.05" value={zoom} onChange={(event) => { const next = Number(event.target.value); setZoom(next); if (next === 1) setOffset({ x: 0, y: 0 }); }} className="w-20 accent-white sm:w-28" />
                  <span className="w-10 text-right tabular-nums">{Math.round(zoom * 100)}%</span>
                </label>
                <button type="button" onClick={() => adjustZoom(0.25)} aria-label="Zoom in" disabled={zoom >= 4} className="grid size-10 place-items-center rounded-lg text-white hover:bg-white/10 disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                  <Plus size={18} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-xs font-bold text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                  <RotateCcw size={14} aria-hidden="true" /><span className="hidden sm:inline">Reset</span>
                </button>
                <button type="button" onClick={() => setIsFullscreen(false)} aria-label="Exit fullscreen image viewer" autoFocus className="grid size-10 place-items-center rounded-lg text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
                  <X size={20} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div
              className={`flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden p-3 sm:p-6 ${zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
              role="group"
              tabIndex={0}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={stopPan}
              onPointerCancel={stopPan}
              onWheel={handleWheel}
              onKeyDown={(event) => {
                if (zoom <= 1) return;
                const step = event.shiftKey ? 40 : 16;
                if (event.key === "ArrowLeft") setOffset((current) => ({ ...current, x: current.x + step }));
                else if (event.key === "ArrowRight") setOffset((current) => ({ ...current, x: current.x - step }));
                else if (event.key === "ArrowUp") setOffset((current) => ({ ...current, y: current.y + step }));
                else if (event.key === "ArrowDown") setOffset((current) => ({ ...current, y: current.y - step }));
                else return;
                event.preventDefault();
              }}
              aria-label="Image viewer. Use arrow keys or drag to pan the zoomed image. Use the zoom controls or mouse wheel to zoom."
            >
              <Image
                src={imageSrc}
                alt={imageAlt}
                width={dimensions.width}
                height={dimensions.height}
                sizes="100vw"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  if (image.naturalWidth && image.naturalHeight) setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
                }}
                style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }}
                className="h-auto max-h-[calc(100dvh-104px)] w-auto max-w-full select-none object-contain transition-transform duration-100"
                draggable={false}
                priority
              />
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2.5 sm:px-4">
              <h2 id="project-preview-title" className="min-w-0 truncate text-sm font-extrabold sm:text-base">{title}</h2>
              <button
                type="button"
                onClick={closePreview}
                aria-label="Close project preview"
                className="grid size-10 shrink-0 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#175cff]"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="flex w-full items-center justify-center bg-slate-50 p-3 sm:p-4">
              <Image
                src={imageSrc}
                alt={imageAlt}
                width={dimensions.width}
                height={dimensions.height}
                sizes="(max-width: 639px) 92vw, 96vw"
                onLoad={(event) => {
                  const image = event.currentTarget;
                  if (image.naturalWidth && image.naturalHeight) setDimensions({ width: image.naturalWidth, height: image.naturalHeight });
                }}
                className="h-auto max-h-[min(72dvh,820px)] w-auto max-w-full object-contain"
                priority
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-3 py-2.5 sm:px-4">
              <button
                type="button"
                onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); setIsFullscreen(true); }}
                className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-bold text-[#175cff] transition-colors hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#175cff]"
              >
                <Expand size={16} aria-hidden="true" /> Inspect fullscreen
              </button>
              {websiteUrl && (
                <a
                  href={websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#175cff] px-4 text-sm font-bold text-white transition-colors hover:bg-[#073fd4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#175cff]"
                >
                  Visit live website <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
