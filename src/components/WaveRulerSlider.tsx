import React, { useMemo, useState } from 'react';
import { computeNormalizedRatio, computeTickWaveMetrics } from '../utils/sliderWave';

interface WaveRulerSliderProps {
  id: string;
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  formatValue: (val: number) => string;
  onChange: (val: number) => void;
  readoutTestId?: string;
  labelTrailing?: React.ReactNode;
  tickCount?: number;
  leftHint?: string;
  centerHint?: string;
  rightHint?: string;
}

export const WaveRulerSlider: React.FC<WaveRulerSliderProps> = ({
  id,
  label,
  min,
  max,
  step = 1,
  value,
  formatValue,
  onChange,
  readoutTestId,
  labelTrailing,
  tickCount = 27,
  leftHint,
  centerHint,
  rightHint,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const ratio = computeNormalizedRatio(value, min, max);
  const ticks = useMemo(
    () => computeTickWaveMetrics(tickCount, ratio, isDragging),
    [tickCount, ratio, isDragging]
  );

  const formatted = formatValue(value);

  return (
    <div className="select-none">
      {/* Header Row: Label + Live Readout */}
      <div className="mb-1 flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-semibold text-slate-700">
          {label}
        </label>
        <div className="flex items-center gap-2">
          {labelTrailing}
          <span
            data-testid={readoutTestId}
            className="font-mono-num min-w-[3.1rem] text-right text-xs font-semibold text-slate-700"
          >
            {formatted}
          </span>
        </div>
      </div>

      {/* Interactive Wave-Tick Ruler Track */}
      <div className="relative mt-0.5 flex h-13 items-end pt-6 pb-1">
        {/* Horizontal padding container so needle/badge never clip at 0% or 100% */}
        <div className="relative mx-2.5 flex h-7 w-full items-end justify-between">
          {/* Vertical Tick Marks */}
          {ticks.map((tick) => {
            const isNear = tick.proximity > 0.45;
            return (
              <span
                key={tick.index}
                aria-hidden="true"
                className="block w-[2.5px] rounded-full transition-[transform,height,opacity,background-color] duration-150 ease-out"
                style={{
                  height: `${tick.heightPx}px`,
                  transform: `translateY(${tick.liftPx}px)`,
                  opacity: tick.opacity,
                  backgroundColor: isNear ? '#1e293b' : '#64748b',
                }}
              />
            );
          })}

          {/* Floating Value Badge + Vertical Needle Thumb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 z-10 -translate-x-1/2 transition-transform duration-150 ease-out"
            style={{
              left: `${ratio * 100}%`,
              transform: `translateX(-50%) scale(${isDragging ? 1.07 : 1})`,
            }}
          >
            {/* Dark Pill Value Badge attached to needle */}
            <div
              className={`font-mono-num mx-auto mb-0.5 flex h-5 min-w-[2.1rem] items-center justify-center rounded-full bg-slate-900 px-2 text-[10.5px] font-bold tracking-tight text-white shadow-[0_4px_12px_rgba(15,23,42,0.28),inset_0_1px_1px_rgba(255,255,255,0.25)] transition-all duration-150 ${
                isDragging ? 'bg-blue-600 shadow-[0_6px_16px_rgba(37,99,235,0.38)]' : ''
              }`}
            >
              {formatted}
            </div>
            {/* Needle Pin Stem */}
            <div
              className={`mx-auto h-5 w-[2.5px] rounded-full transition-colors duration-150 ${
                isDragging ? 'bg-blue-600' : 'bg-slate-900'
              }`}
            />
          </div>
        </div>

        {/* Native accessible range input covering entire ruler track */}
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          onPointerDown={() => setIsDragging(true)}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          onBlur={() => setIsDragging(false)}
          className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
        />
      </div>

      {(leftHint || centerHint || rightHint) && (
        <div className="mt-0.5 flex justify-between text-[10px] font-medium text-slate-500">
          <span>{leftHint ?? ''}</span>
          <span>{centerHint ?? ''}</span>
          <span>{rightHint ?? ''}</span>
        </div>
      )}
    </div>
  );
};
