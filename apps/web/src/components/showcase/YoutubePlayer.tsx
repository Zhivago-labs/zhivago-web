"use client";

import Image from "next/image";
import { useState, type CSSProperties } from "react";
import { Play } from "@/components/icons";
import styles from "./ShowcaseView.module.css";

/** O player do YouTube só é carregado quando a pessoa clica: a página abre leve e sem cookies dele. */
export function YoutubePlayer({ id, poster, label, imageStyle }: { id: string; poster?: string | null; label: string; imageStyle?: CSSProperties }) {
  const [open, setOpen] = useState(false);
  if (open) return (
    <iframe className={styles.coverPlayer} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`} title={label}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
  );
  return <>
    <Image unoptimized loading="lazy" src={poster ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" width={1600} height={600} className={styles.coverImage} style={imageStyle} />
    <button type="button" className={styles.playButton} onClick={() => setOpen(true)} aria-label={`Assistir: ${label}`}><Play size={26} /></button>
  </>;
}
