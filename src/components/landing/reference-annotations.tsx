"use client";
import { useEffect, useState } from "react";

const annotations = [["01", "Hero Section", "Headline, subheadline, CTAs, product visuals"], ["02", "Global Presence", "11 markets with flags"], ["03", "Services Section", "6 core services"], ["04", "Industries Section", "Key industries"], ["05", "Portfolio Section", "Featured work"], ["06", "Process Section", "Five clear steps"], ["07", "Testimonials Section", "Google reviews and videos"], ["08", "CTA Section", "Final consultation"], ["09", "Footer Section", "Complete footer"]];

/** Opt in with /?reference=1; annotations are never enabled by default. */
export function ReferenceAnnotations() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => { setEnabled(new URLSearchParams(window.location.search).get("reference") === "1"); }, []);
  if (!enabled) return null;
  return <aside className="cx-reference" aria-label="Design reference annotations"><div className="cx-reference-rail">{annotations.map(([number, title, copy]) => <div key={number} className={`cx-annotation cx-annotation--${number}`}><b>{number}</b><div><strong>{title}</strong><p>{copy}</p></div></div>)}</div><div className="cx-reference-panel"><h2>Colour palette</h2>{[["#2563EB", "Primary Blue"], ["#1E3A8A", "Dark Blue"], ["#F8FBFF", "Light Blue"], ["#FFFFFF", "White"]].map(([color, label]) => <div key={color}><i style={{ background: color }} /><span>{color}</span><span>{label}</span></div>)}<h2>Typography</h2><h3>Heading</h3><p>Manrope Bold</p><h3>Body</h3><p>DM Sans Regular</p></div></aside>;
}
