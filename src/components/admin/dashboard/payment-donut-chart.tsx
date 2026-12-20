"use client";

import { useState } from "react";

interface PaymentMethodItem {
  name: string;
  percentage: number;
  color: string;
}

interface PaymentDonutChartProps {
  data: PaymentMethodItem[];
}

export function PaymentDonutChart({ data }: PaymentDonutChartProps) {
  const [activeItem, setActiveItem] = useState<PaymentMethodItem | null>(null);

  // SVG parameters
  const size = 180;
  const strokeWidth = 24;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  // Compute stroke offsets for continuous donut segments
  let cumulativePercent = 0;
  const segments = data.map((item) => {
    const strokeDasharray = `${(item.percentage / 100) * circumference} ${circumference}`;
    const strokeDashoffset = -((cumulativePercent / 100) * circumference);
    cumulativePercent += item.percentage;
    return {
      ...item,
      strokeDasharray,
      strokeDashoffset,
    };
  });

  return (
    <section className="admin-chart-card">
      {/* Header */}
      <div className="pb-3 border-b border-slate-100">
        <h3 className="text-sm font-bold text-[#0B1F40]">Payment methods</h3>
        <p className="text-[11px] text-slate-400">Share of inward payment channels</p>
      </div>

      {/* Donut and Legend Layout */}
      <div className="flex flex-col sm:flex-row items-center justify-around gap-6 py-4 flex-1">
        {/* SVG Donut */}
        <div className="relative w-44 h-44 flex items-center justify-center">
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="rotate-[-90deg]">
            {/* Background Track */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="#F1F5F9"
              strokeWidth={strokeWidth}
            />

            {/* Slices */}
            {segments.filter((seg) => seg.percentage > 0).map((seg) => (
              <circle
                key={seg.name}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={seg.strokeDasharray}
                strokeDashoffset={seg.strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-300 cursor-pointer hover:opacity-85"
                onMouseEnter={() => setActiveItem(seg)}
                onMouseLeave={() => setActiveItem(null)}
              />
            ))}
          </svg>

          {/* Donut Center Display */}
          <div className="absolute flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xl font-extrabold text-[#0B1F40] tabular-nums">
              {activeItem ? `${activeItem.percentage}%` : data.length ? "100%" : "—"}
            </span>
            <span className="text-[10px] font-medium text-slate-400">
              {activeItem ? activeItem.name : "Total inflow"}
            </span>
          </div>
        </div>

        {/* Legend List */}
        <div className="flex flex-col justify-center gap-2.5 min-w-[130px]">
          {data.map((item) => (
            <button
              type="button"
              key={item.name}
              className="flex items-center justify-between gap-3 rounded-md text-left text-xs cursor-pointer group"
              onMouseEnter={() => setActiveItem(item)}
              onMouseLeave={() => setActiveItem(null)}
              onFocus={() => setActiveItem(item)}
              onBlur={() => setActiveItem(null)}
              onClick={() => setActiveItem(item)}
            >
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-slate-600 font-medium group-hover:text-[#0B1F40] transition-colors">
                  {item.name}
                </span>
              </div>
              <span className="font-bold text-[#0B1F40] tabular-nums pl-4">
                {item.percentage}%
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
