"use client";

import { useState } from "react";

const formatINR = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

interface MonthData {
  month: string;
  revenue: number;
  collections: number;
}

interface RevenueChartProps {
  data: MonthData[];
}

export function RevenueChart({ data }: RevenueChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Maximum value for scaling (with 15% headroom)
  const maxVal = Math.max(...data.flatMap((d) => [d.revenue, d.collections]), 500000) * 1.15;

  return (
    <section className="admin-chart-card">
      {/* Header & Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-[#0B1F40]">Revenue &amp; collections</h3>
          <p className="text-[11px] text-slate-400">Monthly billing vs. realized cash collections</p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#124BFF]" />
            <span className="text-slate-600 font-medium text-[11px]">Revenue</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-[#93C5FD]" />
            <span className="text-slate-600 font-medium text-[11px]">Collections</span>
          </div>
        </div>
      </div>

      {/* SVG Chart Area */}
      <div className="overflow-x-auto px-1 pb-1" role="region" aria-label="Monthly revenue and collections chart" tabIndex={0}>
      <div className="relative min-w-[440px] pt-8 pb-2 flex-1 flex items-end">
        {/* Horizontal grid lines */}
        <div className="absolute inset-0 flex flex-col justify-between pointer-events-none opacity-40">
          <div className="border-b border-dashed border-slate-200 w-full" />
          <div className="border-b border-dashed border-slate-200 w-full" />
          <div className="border-b border-dashed border-slate-200 w-full" />
          <div className="border-b border-slate-200 w-full" />
        </div>

        {/* Bar Pairs */}
        <div className="w-full h-52 flex items-end justify-between gap-2 sm:gap-4 px-2 relative z-10">
          {data.map((item, idx) => {
            const revHeight = Math.max((item.revenue / maxVal) * 100, 0);
            const colHeight = Math.max((item.collections / maxVal) * 100, 0);
            const isHovered = hoveredIdx === idx;

            return (
              <div
                key={item.month}
                className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
                tabIndex={0}
                role="img"
                aria-label={`${item.month}: revenue ${formatINR(item.revenue)}, collections ${formatINR(item.collections)}`}
              >
                {/* Tooltip on hover */}
                {isHovered && (
                  <div className="absolute -top-12 z-30 bg-[#0B1F40] text-white text-[10px] font-semibold px-2.5 py-1.5 rounded-lg shadow-md whitespace-nowrap pointer-events-none animate-in fade-in zoom-in-95 duration-100">
                    <div>{item.month}: Revenue {formatINR(item.revenue)}</div>
                    <div className="text-sky-300">Collections: {formatINR(item.collections)}</div>
                  </div>
                )}

                {/* Bars Container */}
                <div className="w-full flex items-end justify-center gap-1 sm:gap-2 h-full pb-1">
                  {/* Revenue Bar */}
                  <div
                    style={{ height: `${revHeight}%` }}
                    className={`w-3.5 sm:w-6 bg-[#124BFF] rounded-t-sm transition-all duration-300 ${
                      isHovered ? "brightness-110 shadow-sm" : ""
                    }`}
                  />
                  {/* Collections Bar */}
                  <div
                    style={{ height: `${colHeight}%` }}
                    className={`w-3.5 sm:w-6 bg-[#93C5FD] rounded-t-sm transition-all duration-300 ${
                      isHovered ? "brightness-105 shadow-sm" : ""
                    }`}
                  />
                </div>

                {/* Month Label */}
                <span className="text-[11px] font-medium text-slate-400 mt-2">
                  {item.month}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </section>
  );
}
