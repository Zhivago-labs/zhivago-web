"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Largura em que a página pública é desenhada no modo Desktop da prévia. */
const DESKTOP_WIDTH = 1200;

/**
 * A vitrine responde à largura do bloco (container queries). Dentro do painel do editor, que em
 * muitos monitores tem menos de 600px, o modo “Desktop” virava o layout e a capa de celular. Aqui o
 * modo escolhido define a largura do conteúdo, e o resultado é reduzido para caber no painel.
 */
export function ScaledPreview({ desktop, children }: { desktop: boolean; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ available: 0, height: 0 });

  useEffect(() => {
    if (!outer.current || !inner.current) return;
    const measure = () => setSize({ available: outer.current?.clientWidth ?? 0, height: inner.current?.offsetHeight ?? 0 });
    const observer = new ResizeObserver(measure);
    observer.observe(outer.current);
    observer.observe(inner.current);
    return () => observer.disconnect();
  }, []);

  const scale = desktop && size.available ? Math.min(1, size.available / DESKTOP_WIDTH) : 1;
  return (
    <div ref={outer} style={desktop ? { height: size.height * scale || undefined, overflow: "hidden" } : undefined}>
      <div ref={inner} style={desktop ? { width: Math.max(DESKTOP_WIDTH, size.available), transform: `scale(${scale})`, transformOrigin: "0 0" } : undefined}>
        {children}
      </div>
    </div>
  );
}
