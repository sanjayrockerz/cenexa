import { Activity, ArrowUpRight, Boxes, Check, PackageCheck, ScanLine, ShoppingBasket } from "lucide-react";

/** Lightweight, page native operations illustration built from HTML, CSS and inline SVG. */
export function IndustriesHeroVisual() {
  return (
    <div className="industry-hero-visual" role="img" aria-label="Connected retail operations with inventory, checkout, billing and live business analytics">
      <div className="industry-hero-visual__glow" />
      <div className="industry-hero-visual__orbit industry-hero-visual__orbit--one" />
      <div className="industry-hero-visual__orbit industry-hero-visual__orbit--two" />
      <svg className="industry-hero-visual__connections" viewBox="0 0 620 410" fill="none" aria-hidden="true">
        <path d="M122 206C180 206 166 116 232 116M488 192C430 192 448 298 378 298M248 346C267 304 305 292 350 298" stroke="url(#industry-line)" strokeWidth="2" strokeDasharray="5 8" />
        <circle cx="122" cy="206" r="5" fill="#35BDEB"/><circle cx="232" cy="116" r="5" fill="#35BDEB"/><circle cx="488" cy="192" r="5" fill="#4385FA"/><circle cx="378" cy="298" r="5" fill="#4385FA"/>
        <defs><linearGradient id="industry-line" x1="122" y1="116" x2="488" y2="298"><stop stopColor="#56D6DF"/><stop offset="1" stopColor="#246BFE"/></linearGradient></defs>
      </svg>

      <div className="industry-hero-visual__hub">
        <div className="industry-hub__topline"><span className="industry-hub__brand"><span><Activity size={14}/></span> Operations overview</span><span className="industry-hub__live"><i/>Live</span></div>
        <div className="industry-hub__summary"><div><small>Today&apos;s activity</small><strong>Business is moving</strong></div><span className="industry-hub__trend"><ArrowUpRight size={14}/> +18%</span></div>
        <div className="industry-hub__chart" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div>
        <div className="industry-hub__footer"><span><b/> Orders</span><span><b/> Inventory</span><span><b/> Billing</span></div>
      </div>

      <div className="industry-hero-visual__float industry-hero-visual__inventory">
        <div className="industry-float__icon industry-float__icon--mint"><Boxes size={17}/></div>
        <span className="industry-float__eyebrow">Stock control</span><strong>Inventory in sync</strong>
        <div className="industry-stock-row"><PackageCheck size={14}/><span>Everyday essentials</span><b>84%</b></div>
        <div className="industry-stock-track"><i/></div>
      </div>

      <div className="industry-hero-visual__float industry-hero-visual__checkout">
        <div className="industry-float__icon industry-float__icon--blue"><ShoppingBasket size={17}/></div>
        <span className="industry-float__eyebrow">Point of sale</span><strong>Checkout ready</strong>
        <div className="industry-checkout__screen"><ScanLine size={17}/><span/><span/><b><Check size={11}/></b></div>
      </div>

      <span className="industry-hero-visual__spark industry-hero-visual__spark--one"/><span className="industry-hero-visual__spark industry-hero-visual__spark--two"/>
    </div>
  );
}
