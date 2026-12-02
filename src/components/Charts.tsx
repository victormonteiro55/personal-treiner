import React, { useState } from 'react';
import type { WeeklyVolumePoint } from '../utils/analytics';

interface VolumeBarChartProps {
  data: WeeklyVolumePoint[];
  emptyLabel: string;
  locale?: string;
}

export const VolumeBarChart: React.FC<VolumeBarChartProps> = ({
  data,
  emptyLabel,
  locale = 'de-DE',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVolume = Math.max(...data.map((d) => d.volumeKg), 100);
  const hasAnyVolume = data.some((d) => d.volumeKg > 0);

  if (!hasAnyVolume) {
    return (
      <div className="h-52 flex items-center justify-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-500 dark:text-slate-400">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="h-52 flex items-end gap-3 pt-6 pb-2">
        {data.map((point, idx) => {
          const heightPct = Math.max(4, Math.round((point.volumeKg / maxVolume) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={point.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="flex-1 flex flex-col items-center h-full justify-end gap-2 group"
            >
              <div className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 h-4">
                {isHovered || point.volumeKg > 0 ? `${point.volumeKg.toLocaleString(locale)}` : ''}
              </div>
              <div className="w-full flex-1 flex items-end">
                <div
                  style={{ height: `${heightPct}%` }}
                  className={`w-full rounded-t-md transition-all duration-150 ${
                    point.volumeKg > 0
                      ? isHovered
                        ? 'bg-emerald-600 dark:bg-emerald-400'
                        : 'bg-emerald-500/85 dark:bg-emerald-500/80'
                      : 'bg-slate-100 dark:bg-slate-800'
                  }`}
                />
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">{point.label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
