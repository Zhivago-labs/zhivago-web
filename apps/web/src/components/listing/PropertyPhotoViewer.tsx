"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowUpRight, Check, ChevronLeft, ChevronRight, LayoutGrid, MapPin,
  Maximize2, Share2, X, ZoomIn, ZoomOut,
} from "@/components/icons";
import { FavoriteButton } from "@/components/favorites/FavoriteButton";
import { listingHref, rememberCatalogCard } from "@/lib/catalog-navigation";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { preloadImage } from "@/lib/useSmoothImage";
import { ImageLoadingIndicator } from "./ImageLoadingIndicator";
import { ListingThumbnail } from "./ListingThumbnail";
import { usePhotoGestures } from "./usePhotoGestures";
import styles from "./PropertyPhotoViewer.module.css";

export interface PhotoViewerImage {
  id?: string;
  url: string;
  blur?: string | null;
}

interface PropertyPhotoViewerProps {
  isOpen: boolean;
  onClose: () => void;
  images: PhotoViewerImage[];
  initialIndex?: number;
  previewSrc?: string;
  title: string;
  location?: string;
  priceLabel?: string;
  listingId?: string;
  returnTo?: string;
}

export function PropertyPhotoViewer(props: PropertyPhotoViewerProps) {
  if (!props.isOpen || !props.images.length || typeof document === "undefined") return null;
  return createPortal(<Viewer {...props} />, document.body);
}

function Viewer({
  onClose, images, initialIndex = 0, previewSrc, title, location, priceLabel, listingId, returnTo,
}: PropertyPhotoViewerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const modeButton = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const [grid, setGrid] = useState(false);
  const [message, setMessage] = useState("");
  const [shown, setShown] = useState<{ url: string; ratio: number }>();
  const [failed, setFailed] = useState(false);
  const multiple = images.length > 1;
  const src = images[index]?.url ?? images[0].url;
  const previous = shown?.url ?? (previewSrc !== src ? previewSrc : undefined);
  const loading = shown?.url !== src && !failed;
  const canZoom = !loading && !failed;
  const gestures = usePhotoGestures(delta => goTo(index + delta), canZoom);
  const { scale, x, y } = gestures.view;
  const zoomLabel = scale > 1 ? "Reduzir zoom" : "Ampliar foto";
  const modeLabel = grid ? "Ver carrossel" : "Mostrar todas em grade";

  useLayoutEffect(() => {
    const modal = dialog.current!;
    const root = document.documentElement;
    const { scrollX, scrollY } = window;
    const { overflow } = root.style;
    const { overflow: bodyOverflow, paddingRight } = document.body.style;
    // Compensa a barra de rolagem no body: scrollbar-gutter deixaria uma faixa clara ao lado da galeria.
    const scrollbar = window.innerWidth - root.clientWidth;
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    root.style.overflow = document.body.style.overflow = "hidden";
    document.body.dataset.photoViewerOpen = "true";
    modal.showModal();
    window.dispatchEvent(new CustomEvent("zhivago:photo-viewer", { detail: { open: true } }));

    return () => {
      modal.close();
      root.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      document.body.style.overflow = bodyOverflow;
      delete document.body.dataset.photoViewerOpen;
      window.scrollTo({ left: scrollX, top: scrollY, behavior: "instant" });
      window.dispatchEvent(new CustomEvent("zhivago:photo-viewer", { detail: { open: false } }));
    };
  }, []);
  useDialogFocus(dialog, true, onClose);

  useEffect(() => {
    if (!multiple) return;
    const timer = setTimeout(() => {
      for (const delta of [1, -1]) void preloadImage(images[(index + delta + images.length) % images.length].url);
    }, 150);
    return () => clearTimeout(timer);
  }, [images, index, multiple]);

  useEffect(() => {
    const row = strip.current;
    const active = row?.children[index] as HTMLElement | undefined;
    if (!row || !active || grid) return;
    row.scrollTo({ left: active.offsetLeft + (active.offsetWidth - row.clientWidth) / 2 });
  }, [index, grid]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 2500);
    return () => clearTimeout(timer);
  }, [message]);

  async function share() {
    const url = listingId ? new URL(listingHref(listingId), window.location.origin).href : window.location.href;
    try {
      if (!navigator.clipboard && navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setMessage("Link copiado!");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Não foi possível compartilhar o link.");
    }
  }

  function goTo(next: number) {
    gestures.reset();
    setFailed(false);
    setIndex((next + images.length) % images.length);
    if (grid) {
      setGrid(false);
      modeButton.current?.focus();
    }
  }

  return (
    <dialog
      ref={dialog}
      role="dialog"
      className={styles.overlay}
      data-grid={grid}
      aria-label={`Galeria de fotos de ${title}`}
      aria-modal="true"
      onCancel={onClose}
      onKeyDown={event => {
        if (!grid && multiple && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
          event.preventDefault();
          goTo(index + (event.key === "ArrowLeft" ? -1 : 1));
        }
      }}
    >
      <header className={styles.bar}>
        <h2 className={styles.title}>{title}</h2>
        {multiple && (
          <span className={styles.counter} aria-live="polite" aria-atomic="true">
            {grid ? `${images.length} fotos` : `${index + 1} / ${images.length}`}
          </span>
        )}
        <div className={styles.actions}>
          {multiple && (
            <button type="button" ref={modeButton} className={styles.icon} title={modeLabel} aria-label={modeLabel}
              onClick={() => { gestures.reset(); setGrid(!grid); }}>
              {grid ? <Maximize2 size={21} /> : <LayoutGrid size={21} />}
            </button>
          )}
          {!grid && (
            <button type="button" className={styles.icon} onClick={gestures.toggleZoom} title={zoomLabel}
              aria-label={zoomLabel} aria-disabled={!canZoom}>
              {scale > 1 ? <ZoomOut size={21} /> : <ZoomIn size={21} />}
            </button>
          )}
          <button type="button" className={styles.icon} onClick={share} title="Compartilhar anúncio" aria-label="Compartilhar">
            {message === "Link copiado!" ? <Check size={21} /> : <Share2 size={21} />}
          </button>
          <button type="button" className={styles.icon} onClick={onClose} aria-label="Fechar galeria (Esc)" title="Fechar galeria (Esc)">
            <X size={22} />
          </button>
        </div>
        <span role="status" className={styles.message}>{message}</span>
      </header>

      {grid && (
        <div className={styles.gridScroll}>
          <div className={styles.grid}>
            {images.map((image, i) => (
              <button type="button" key={image.id ?? i} className={styles.tile} onClick={() => goTo(i)}
                aria-label={`Abrir foto ${i + 1}`} aria-current={index === i}>
                <ListingThumbnail url={image.url} blur={image.blur} alt="" className={styles.thumbImage} />
                <span>{i + 1}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={styles.carousel} hidden={grid}>
        <div className={styles.stage} onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
          {multiple && (
            <button type="button" className={`${styles.icon} ${styles.prev}`} onClick={() => goTo(index - 1)}
              aria-label="Foto anterior" title="Foto anterior (←)"><ChevronLeft size={24} /></button>
          )}
          <button type="button" {...gestures.handlers} className={styles.frame}
            aria-label={`${zoomLabel} — ${title}, foto ${index + 1}`}
            aria-disabled={!canZoom}
            data-zoom={scale > 1}
            style={shown ? { width: `${shown.ratio * 100}cqh`, aspectRatio: shown.ratio } : { height: "100%" }}>
            {/* A nova foto é decodificada no próprio elemento antes de substituir a anterior. */}
            {[previous, loading ? src : undefined].map((url, i) => {
              if (!url) return null;
              const pending = i === 1;
              return (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={url} src={url} draggable={false} alt="" aria-hidden="true"
                  style={{ visibility: pending ? "hidden" : "visible", transform: `translate(${x}px, ${y}px) scale(${scale})` }}
                  onLoad={pending ? async event => {
                    const img = event.currentTarget;
                    await img.decode().catch(() => {});
                    if (img.isConnected) setShown({ url, ratio: img.naturalWidth / img.naturalHeight });
                  } : undefined}
                  onError={event => {
                    event.currentTarget.hidden = true;
                    if (pending) setFailed(true);
                  }} />
              );
            })}
          </button>
          {multiple && (
            <button type="button" className={`${styles.icon} ${styles.next}`} onClick={() => goTo(index + 1)}
              aria-label="Próxima foto" title="Próxima foto (→)"><ChevronRight size={24} /></button>
          )}
          <ImageLoadingIndicator visible={loading && !shown} />
          {loading && shown && <span className={`${styles.notice} ${styles.late}`} role="status">Carregando foto…</span>}
          {failed && (
            <div role="alert" className={styles.notice}>
              Foto {index + 1} indisponível.
              <button type="button" onClick={() => { gestures.handlers.ref.current?.focus(); setFailed(false); }}>Tentar novamente</button>
            </div>
          )}
          {scale > 1 && (
            <button type="button" className={styles.notice} onClick={() => { gestures.handlers.ref.current?.focus(); gestures.toggleZoom(); }} aria-label="Restaurar tamanho original">
              <ZoomOut size={17} /> {scale.toFixed(1)}×
            </button>
          )}
        </div>
        {multiple && (
          <div className={styles.strip} ref={strip}>
            {images.map((image, i) => (
              <button type="button" key={image.id ?? i} className={styles.thumb} aria-current={i === index}
                onClick={() => goTo(i)} aria-label={`Ver foto ${i + 1}`}>
                <ListingThumbnail url={image.url} blur={image.blur} alt="" className={styles.thumbImage} />
              </button>
            ))}
          </div>
        )}
      </div>

      {listingId && (
        <footer className={styles.footer}>
          <div className={styles.meta}>
            {location && <div className={styles.location}><MapPin size={17} /><span>{location}</span></div>}
            {priceLabel && <strong>{priceLabel}</strong>}
          </div>
          <FavoriteButton listingId={listingId} size={21} className={styles.favorite} />
          <Link href={listingHref(listingId, returnTo)} className={styles.cta} onClick={onClose}
            onNavigate={returnTo ? () => rememberCatalogCard("imovel-" + listingId) : undefined}>
            Ver anúncio <ArrowUpRight size={17} />
          </Link>
        </footer>
      )}
    </dialog>
  );
}
