"use client";

import { ExternalLink, Video } from "lucide-react";
import { resolveVideoSource } from "@/lib/utils/video-source";

type VideoTestimonialPlayerProps = {
  url: string;
  title: string;
  autoPlay?: boolean;
  className?: string;
};

export function VideoTestimonialPlayer({ url, title, autoPlay = false, className = "" }: VideoTestimonialPlayerProps) {
  const source = resolveVideoSource(url);
  const frameClass = `absolute inset-0 h-full w-full ${className}`;

  if (source.kind === "file") {
    return (
      <video
        className={frameClass}
        src={source.src}
        title={title}
        controls
        playsInline
        preload="metadata"
        autoPlay={autoPlay}
      >
        Your browser cannot play this video. <a href={source.openUrl}>Open the video</a>.
      </video>
    );
  }

  if (source.kind === "youtube" || source.kind === "vimeo") {
    const embedUrl = new URL(source.embedUrl);
    if (autoPlay) embedUrl.searchParams.set("autoplay", "1");
    embedUrl.searchParams.set("playsinline", "1");
    if (source.kind === "youtube") embedUrl.searchParams.set("rel", "0");

    return (
      <div className="absolute inset-0 flex flex-col">
        <iframe
          src={embedUrl.toString()}
          title={title}
          className="min-h-0 w-full flex-1 border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
        <a
          href={source.openUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex shrink-0 items-center justify-center gap-2 bg-slate-950 px-3 py-2 text-xs text-white hover:bg-slate-800"
        >
          If playback is blocked, watch on {source.kind === "youtube" ? "YouTube" : "Vimeo"}
          <ExternalLink size={13} aria-hidden="true" />
        </a>
      </div>
    );
  }

  if (source.kind === "external") {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-slate-200">
        <Video size={36} className="text-blue-300" aria-hidden="true" />
        <p className="text-sm">This provider does not support an embedded player.</p>
        <a href={source.openUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500">
          Open video <ExternalLink size={15} aria-hidden="true" />
        </a>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-slate-200">
      <Video size={36} className="text-slate-500" aria-hidden="true" />
      <p className="text-sm">This video link is invalid or unsupported.</p>
      <p className="text-xs text-slate-400">Use a YouTube, Vimeo, or direct video URL.</p>
    </div>
  );
}
