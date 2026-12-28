import type { CSSProperties, SyntheticEvent } from "react";

/**
 * Miniatura (480px, ~30 KB) de uma foto de anúncio, pra cards e listas. O backend grava
 * `<nome>.thumb.webp` ao lado de cada foto enviada; foto externa (importação por CSV) não tem
 * miniatura e volta como está.
 */
export function thumbnailUrl(url: string | undefined): string | undefined {
  if (!url || !url.includes("/uploads/") || !url.endsWith(".webp") || url.endsWith(".thumb.webp")) return url;
  return url.replace(/\.webp$/, ".thumb.webp");
}

/**
 * Props de <img> que usam a miniatura e caem pra foto original se ela não existir (upload antigo
 * ainda sem miniatura gerada).
 */
export function thumbnailImgProps(url: string | undefined, fallback = "/placeholder.jpg") {
  const original = url || fallback;
  return {
    src: thumbnailUrl(url) || fallback,
    onError: (event: SyntheticEvent<HTMLImageElement>) => {
      const img = event.currentTarget;
      if (img.getAttribute("src") !== original) img.src = original;
    },
  };
}

/**
 * Fundo com a prévia borrada da foto (`ListingImage.blur`, vem junto com os dados do anúncio): aparece
 * com a página, antes de qualquer download. `sharper` é uma versão melhor que talvez já esteja no
 * cache (a miniatura, em quem veio da lista) e cobre a prévia assim que existir.
 */
export function photoPreview(blur: string | null | undefined, sharper?: string, focus: { x: number; y: number } = { x: 50, y: 50 }): CSSProperties | undefined {
  const layers: string[] = [];
  if (sharper) layers.push(`url("${sharper.replace(/["\\\n\r]/g, encodeURIComponent)}")`);
  if (blur && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(blur)) {
    // O SVG suaviza a prévia de 16px; o feFuncA mantém as bordas opacas.
    // A prévia só alinha em 3 posições por eixo; borrada, basta para seguir o ponto focal da foto.
    const align = (value: number) => (value < 33 ? "Min" : value > 66 ? "Max" : "Mid");
    const svg = `<svg xmlns='http://www.w3.org/2000/svg'><filter id='b' color-interpolation-filters='sRGB'><feGaussianBlur stdDeviation='14'/><feComponentTransfer><feFuncA type='discrete' tableValues='1 1'/></feComponentTransfer></filter><image width='100%' height='100%' preserveAspectRatio='x${align(focus.x)}Y${align(focus.y)} slice' filter='url(#b)' href='${blur}'/></svg>`;
    layers.push(`url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
  }
  if (layers.length === 0) return undefined;
  return { backgroundImage: layers.join(", "), backgroundSize: "cover", backgroundPosition: `${focus.x}% ${focus.y}%` };
}

/**
 * `ref` de <img>: a foto que ainda está baixando entra com uma transição curta sobre o fundo. Foto já
 * pronta (cache ou baixada antes de a página ficar interativa) aparece direto, sem piscar.
 */
export function fadeInPhoto(img: HTMLImageElement | null): void {
  if (!img || img.complete) return;
  img.style.opacity = "0";
  const show = () => {
    img.style.opacity = "";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
    }
  };
  img.addEventListener("load", show, { once: true });
  img.addEventListener("error", () => { img.style.opacity = ""; }, { once: true });
}
