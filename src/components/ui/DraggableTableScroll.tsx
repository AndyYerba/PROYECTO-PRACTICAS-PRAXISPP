import { useRef, useState } from 'react';

interface DraggableTableScrollProps {
  children: React.ReactNode;
  className?: string;
}

const INTERACTIVE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"]';

export function DraggableTableScroll({
  children,
  className = '',
}: DraggableTableScrollProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const [isDragging, setIsDragging] = useState(false);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    // Solo botón primario del mouse
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest(INTERACTIVE_SELECTOR)) {
      return;
    }

    const el = containerRef.current;
    if (!el) return;

    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state.active) return;

    const el = containerRef.current;
    if (!el) return;

    const totalDx = e.clientX - state.startX;
    const totalDy = e.clientY - state.startY;
    if (!state.moved && (Math.abs(totalDx) > 4 || Math.abs(totalDy) > 4)) {
      state.moved = true;
    }

    if (!state.moved) return;

    // Desplazamiento horizontal dentro de la tabla
    el.scrollLeft = state.startScrollLeft - totalDx;

    // Desplazamiento vertical: primero dentro de la tabla si tiene scroll interno,
    // y el excedente lo aplica al scroll de la ventana para poder subir/bajar cómodamente
    const stepDy = e.clientY - state.lastY;
    state.lastX = e.clientX;
    state.lastY = e.clientY;

    const canScrollInternally = el.scrollHeight > el.clientHeight + 2;
    if (canScrollInternally) {
      const prevTop = el.scrollTop;
      el.scrollTop = prevTop - stepDy;
      const consumed = prevTop - el.scrollTop;
      const remaining = stepDy - consumed;
      if (Math.abs(remaining) > 0.5) {
        window.scrollBy(0, -remaining);
      }
    } else {
      window.scrollBy(0, -stepDy);
    }
  };

  const endDrag = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsDragging(false);
    // Limpia el flag moved en el siguiente tick luego de clickCapture
    setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 0);
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dragStateRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      onClickCapture={handleClickCapture}
      className={`overflow-auto max-h-[70vh] print:max-h-none print:overflow-visible ${
        isDragging ? 'cursor-grabbing select-none' : 'cursor-grab'
      } ${className}`}
    >
      {children}
    </div>
  );
}
