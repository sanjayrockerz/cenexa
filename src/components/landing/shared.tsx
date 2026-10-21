import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

export function WhatsAppIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.4 11.6a8.4 8.4 0 0 1-12.5 7.3L3 20.4l1.5-4.7a8.4 8.4 0 1 1 15.9-4.1Z" stroke="currentColor" strokeWidth="1.6" /><path d="M8.2 7.5c-.5.1-1 .8-.9 1.6.4 3 3.2 5.9 6.4 6.3.8.1 1.7-.7 1.8-1.2l-2.3-1.3-.9 1c-1.3-.6-2.3-1.5-2.9-2.8l.9-.9-1.2-2.6-.9-.1Z" fill="currentColor" /></svg>;
}

export function ConsultationLink({ children = "Get a Free Consultation", light = false }: { children?: ReactNode; light?: boolean }) {
  return <Link href="/contact" className={`cx-button ${light ? "cx-button--light" : "cx-button--primary"}`}>{children}<ArrowRight size={14} aria-hidden="true" /></Link>;
}

export function BrowserPreview({ type = "software" }: { type?: string }) {
  return <div className={`cx-preview cx-preview--${type}`} aria-hidden="true">
    <div className="cx-preview__chrome"><i /><i /><i /><span /><b>•••</b></div>
    {type === "website" || type === "restaurant" || type === "estate" ? <div className="cx-preview__website"><div><small>{type === "restaurant" ? "THE TABLE" : type === "estate" ? "HOMES & SPACES" : "YOUR BUSINESS"}</small><strong>{type === "restaurant" ? "Great food.\nGood company." : type === "estate" ? "A place to\ncall home." : "Built for\nwhat’s next."}</strong><i /></div><div className="cx-preview__art"><span /><span /><span /></div></div> : type === "marketing" ? <div className="cx-preview__marketing"><div className="cx-social-marks"><b>f</b><b>◎</b><b>▶</b></div><ChartBars /><div className="cx-preview__reel"><span>CONTENT<br />THAT<br />CONNECTS.</span></div></div> : <div className="cx-preview__dashboard"><aside><i /><i /><i /><i /></aside><div><div className="cx-preview__stats"><i /><i /><i /></div><div className="cx-preview__graphs"><ChartBars /><ChartBars /></div><div className="cx-preview__rows"><i /><i /><i /></div></div></div>}
  </div>;
}

export function ChartBars() { return <div className="cx-chart-bars" aria-hidden="true">{[24, 46, 36, 66, 55, 82, 100].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}</div>; }
