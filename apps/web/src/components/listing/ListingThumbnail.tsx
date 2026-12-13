"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { thumbnailUrl } from "@/lib/images";
import styles from "./ListingThumbnail.module.css";

type Props = { url?: string; alt: string; className: string };

export function ListingThumbnail(props: Props) {
  return <ThumbnailImage key={props.url} {...props} />;
}

/**
 * Miniatura do anúncio: tenta a `.thumb.webp`, cai para a foto original e, se ela também falhar
 * (ou não houver foto), mostra "Foto indisponível" no mesmo espaço.
 */
function ThumbnailImage({ url, alt, className }: Props) {
  const [src, setSrc] = useState(() => thumbnailUrl(url));
  const imgRef = useRef<HTMLImageElement>(null);

  // Só avança se quem falhou é a imagem atual (o efeito e o onError podem avisar da mesma falha).
  const fail = useCallback((failed: string | null) => {
    setSrc((current) => (failed !== current ? current : current !== url ? url : undefined));
  }, [url]);

  // A imagem vem renderizada do servidor: se o erro de carregamento acontecer antes da hidratação,
  // o onError do React não dispara. Imagem já "completa" sem largura é imagem quebrada.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) fail(img.getAttribute("src"));
  }, [src, fail]);

  if (!src) {
    return <span className={className}><span className={styles.unavailable}>Foto indisponível</span></span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img ref={imgRef} src={src} alt={alt} className={className} loading="lazy"
      onError={(event) => fail(event.currentTarget.getAttribute("src"))} />
  );
}
