import React, { useRef, useState } from 'react';
import {
  HUD_ITEM_META,
  moveHudItemByDelta,
  resolveHudItemScreenRect,
  type HudItemId,
  type HudItemLayout,
} from '../utils/hudPresets';

interface HudPositionWrapperProps {
  itemId: HudItemId;
  layout: HudItemLayout;
  viewportWidth: number;
  viewportHeight: number;
  hidden?: boolean;
  hudEditing: boolean;
  selected: boolean;
  onSelectHudItem: (id: HudItemId) => void;
  onMoveHudItem: (id: HudItemId, next: HudItemLayout) => void;
  children: React.ReactNode;
}

export const HudPositionWrapper: React.FC<HudPositionWrapperProps> = ({
  itemId,
  layout,
  viewportWidth,
  viewportHeight,
  hidden = false,
  hudEditing,
  selected,
  onSelectHudItem,
  onMoveHudItem,
  children,
}) => {
  const meta = HUD_ITEM_META[itemId];
  const rect = resolveHudItemScreenRect(
    itemId,
    layout,
    viewportWidth,
    viewportHeight,
    12
  );

  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startLayout: HudItemLayout;
    moved: boolean;
  } | null>(null);

  const effectiveHidden = hidden && !hudEditing;

  const handleEditPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!hudEditing) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectHudItem(itemId);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startLayout: layout,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleEditPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 3) {
      drag.moved = true;
    }
    if (drag.moved) {
      const nextLayout = moveHudItemByDelta(
        itemId,
        drag.startLayout,
        dx,
        dy,
        viewportWidth,
        viewportHeight,
        12
      );
      onMoveHudItem(itemId, nextLayout);
    }
  };

  const handleEditPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const showLabelAbove = rect.centerY > viewportHeight * 0.5;

  return (
    <div
      data-hud-wrapper={itemId}
      className={`fixed z-35 select-none ${
        effectiveHidden ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      style={{
        left: `${rect.baseLeft}px`,
        top: `${rect.baseTop}px`,
        width: `${meta.baseWidth}px`,
        height: `${meta.baseHeight}px`,
        transform: `scale(${effectiveHidden ? 0.72 : rect.scale})`,
        transformOrigin: 'center center',
        opacity: effectiveHidden ? 0 : 1,
        transition: isDragging
          ? 'none'
          : 'left 240ms cubic-bezier(0.22,1,0.36,1), top 240ms cubic-bezier(0.22,1,0.36,1), transform 220ms cubic-bezier(0.22,1,0.36,1), opacity 220ms ease',
      }}
      aria-hidden={effectiveHidden}
    >
      <div className="relative flex h-full w-full items-center justify-center">
        {children}

        {hudEditing && (
          <button
            type="button"
            data-testid={`hud-item-${itemId}`}
            data-hud-selected={selected ? 'true' : 'false'}
            aria-label={`Customize ${meta.label} position and size`}
            aria-pressed={selected}
            onClick={(e) => {
              e.stopPropagation();
              onSelectHudItem(itemId);
            }}
            onPointerDown={handleEditPointerDown}
            onPointerMove={handleEditPointerMove}
            onPointerUp={handleEditPointerUp}
            onPointerCancel={handleEditPointerUp}
            style={{ touchAction: 'none' }}
            className={`absolute -inset-1.5 z-30 flex items-center justify-center rounded-full transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isDragging
                ? 'cursor-grabbing ring-2 ring-blue-600 bg-blue-500/15 shadow-[0_0_0_4px_rgba(37,99,235,0.2)]'
                : selected
                ? 'cursor-grab ring-2 ring-blue-600 bg-blue-500/10 shadow-[0_0_0_4px_rgba(59,130,246,0.16)]'
                : 'cursor-grab border-2 border-dashed border-slate-500/75 bg-white/10 hover:border-blue-500 hover:bg-blue-500/10'
            }`}
          >
            {selected && (
              <span
                className={`font-mono-num pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full bg-slate-900/90 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-white shadow-md ${
                  showLabelAbove ? '-top-6' : '-bottom-6'
                }`}
              >
                {meta.shortLabel} · {Math.round(rect.scale * 100)}%
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  );
};
