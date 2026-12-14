"use client";

import Image from "next/image";
import { ArrowUpRight, X } from "lucide-react";
import { useRef } from "react";

type ProjectImagePreviewProps = {
  title: string;
  imageSrc: string;
  imageAlt: string;
  websiteUrl?: string;
};

export function ProjectImagePreview({ title, imageSrc, imageAlt, websiteUrl }: ProjectImagePreviewProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-[#175cff] transition-colors hover:text-[#073fd4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#175cff]"
        aria-haspopup="dialog"
      >
        View details <ArrowUpRight size={16} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        aria-label={`${title} project image`}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="m-auto w-[min(96vw,1280px)] max-w-none overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-[#102a43] shadow-2xl backdrop:bg-slate-950/75"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 sm:px-6">
          <h2 className="min-w-0 truncate text-base font-extrabold sm:text-lg">{title}</h2>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close project preview"
            className="grid size-10 shrink-0 place-items-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#175cff]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="relative h-[min(72dvh,820px)] w-full bg-slate-50">
          <Image src={imageSrc} alt={imageAlt} fill sizes="96vw" className="object-contain" />
        </div>
        {websiteUrl && (
          <div className="flex justify-end border-t border-slate-200 px-4 py-3 sm:px-6">
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#175cff] px-4 text-sm font-bold text-white transition-colors hover:bg-[#073fd4]"
            >
              Visit live website <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
        )}
      </dialog>
    </>
  );
}
