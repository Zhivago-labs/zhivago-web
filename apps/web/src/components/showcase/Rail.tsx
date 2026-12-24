"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "@/components/icons";
import styles from "./Rail.module.css";

/**
 * Carrossel sem reprodução automática: rola com o dedo, com o teclado ou pelos botões, e segue
 * funcionando sem JavaScript (é uma lista que rola de lado). `cover` = um item por vez, sobre a capa.
 */
export function Rail({ label, cover = false, children }: { label: string; cover?: boolean; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });
  const count = Children.count(children);

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const measure = () => setEdge({ start: element.scrollLeft <= 2, end: element.scrollLeft + element.clientWidth >= element.scrollWidth - 2 });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener("scroll", measure); };
  }, [count]);

  const move = (direction: 1 | -1) => {
    const element = track.current;
    if (!element) return;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollBy({ left: direction * element.clientWidth * (cover ? 1 : 0.85), behavior: smooth ? "smooth" : "auto" });
  };
  const scrolls = !(edge.start && edge.end);

  return (
    <div className={`${styles.rail} ${cover ? styles.cover : ""}`} role="group" aria-roledescription="carrossel" aria-label={label}>
      <ul ref={track} className={styles.track} tabIndex={scrolls ? 0 : undefined} aria-label={scrolls ? `${label}: role para o lado` : undefined}>
        {Children.map(children, (child) => <li>{child}</li>)}
      </ul>
      {scrolls && <div className={styles.controls}>
        <button type="button" aria-label="Anterior" disabled={edge.start} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
        <button type="button" aria-label="Próximo" disabled={edge.end} onClick={() => move(1)}><ChevronRight size={18} /></button>
      </div>}
    </div>
  );
}
