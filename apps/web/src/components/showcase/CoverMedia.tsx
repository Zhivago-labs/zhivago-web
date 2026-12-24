import Image from "next/image";
import type { ShowcaseView } from "@/lib/showcase-api";
import { Rail } from "./Rail";
import { YoutubePlayer } from "./YoutubePlayer";
import styles from "./ShowcaseView.module.css";

/** Imagem, carrossel ou vídeo da capa, com o mesmo ponto focal. `alt` vazio quando o título vai por cima. */
export function CoverMedia({ look, name, alt, preview }: { look: ShowcaseView["appearance"]; name: string; alt: string; preview: boolean }) {
  const focus = { objectPosition: `${look.coverFocusX}% ${look.coverFocusY}%` };
  if (look.coverKind === "video" && look.coverYoutubeId) return <YoutubePlayer key={look.coverYoutubeId} id={look.coverYoutubeId} poster={look.coverUrl} label={`Vídeo de ${name}`} imageStyle={focus} />;

  const mobile = look.coverMobileUrl && look.coverMobileUrl !== look.coverUrl ? look.coverMobileUrl : null;
  const main = look.coverUrl && <>
    {/* Capa de celular opcional: troca pela largura do bloco (vale também na prévia). */}
    <Image unoptimized priority={!preview} src={look.coverUrl} alt={alt} width={1600} height={600} className={`${styles.coverImage} ${mobile ? styles.coverDesktop : ""}`} style={focus} />
    {mobile && <Image unoptimized priority={!preview} src={mobile} alt={alt} width={900} height={900} className={`${styles.coverImage} ${styles.coverMobile}`} style={focus} />}
  </>;
  if (look.coverKind !== "carousel" || !look.coverSlides.length) return main;
  return (
    <Rail cover label={`Fotos de ${name}`}>
      {main && <div className={styles.coverSlide}>{main}</div>}
      {look.coverSlides.map((url, index) => (
        <Image key={url} unoptimized loading="lazy" src={url} alt={`Foto ${index + 2} de ${name}`} width={1600} height={600} className={styles.coverImage} />
      ))}
    </Rail>
  );
}
