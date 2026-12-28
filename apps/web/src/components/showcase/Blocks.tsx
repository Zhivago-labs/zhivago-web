import Image from "next/image";
import { MapEmbed } from "@/components/listing/MapEmbed";
import { OpenNewWindow, Star } from "@/components/icons";
import { photoPreview } from "@/lib/images";
import type { SectionType, SocialNetwork, ViewBlock } from "@/lib/showcase-api";
import { LeadForm } from "./LeadForm";
import { ShowcaseListings } from "./ShowcaseListings";
import { YoutubePlayer } from "./YoutubePlayer";
import styles from "./Blocks.module.css";

export type ContentViewBlock = Exclude<ViewBlock, { type: SectionType }>;
type Cta = NonNullable<Extract<ViewBlock, { type: "banner" }>["cta"]>;

const NETWORKS: Record<SocialNetwork, string> = { instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", tiktok: "TikTok", linkedin: "LinkedIn" };

export const blockAnchor = (block: { id: string; type: string }) => (block.type === "form" ? "encontre-meu-imovel" : `secao-${block.id}`);

/** Conteúdo dos blocos adicionados pela imobiliária. Todo texto é exibido como texto puro. */
export function ContentBlock({ block, previews, headingId, organizationId, basePath, ctaHref, onWhatsApp }: {
  block: ContentViewBlock;
  previews?: Record<string, string>;
  headingId: string;
  organizationId: string;
  basePath?: string;
  ctaHref: (cta: Cta) => string | null;
  onWhatsApp: () => void;
}) {
  const heading = block.title && <h2 id={headingId}>{block.title}</h2>;
  switch (block.type) {
    case "banner": {
      const href = block.cta && ctaHref(block.cta);
      const external = block.cta?.target === "url" || block.cta?.target === "whatsapp";
      return (
        <div className={`${styles.banner} ${block.imageUrl ? styles.bannerPhoto : ""}`}>
          {block.imageUrl && <Image unoptimized loading="lazy" src={block.imageUrl} alt="" width={1600} height={600} style={photoPreview(previews?.[block.imageUrl])} />}
          <div>
            {heading}
            {block.text && <p>{block.text}</p>}
            {href && <a className={styles.cta} href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
              onClick={block.cta?.target === "whatsapp" ? onWhatsApp : undefined}>{block.cta!.label}</a>}
          </div>
        </div>
      );
    }
    case "collection":
      return <>{heading}<ShowcaseListings listings={block.listings} layout={block.layout} label={block.title} returnTo={() => basePath} /></>;
    case "gallery":
      return <>{heading}<ul className={styles.gallery}>{block.items.map((item, index) => (
        <li key={index}><figure>
          <div className={styles.media}>{item.kind === "image"
            ? <Image unoptimized loading="lazy" src={item.url} alt={item.caption || `Foto ${index + 1} da galeria`} width={800} height={600} style={photoPreview(previews?.[item.url])} />
            : <YoutubePlayer key={item.youtubeId} id={item.youtubeId} label={item.caption || `Vídeo ${index + 1} da galeria`} />}</div>
          {item.caption && <figcaption>{item.caption}</figcaption>}
        </figure></li>
      ))}</ul></>;
    case "differentials":
      return <>{heading}{block.text && <p className={styles.text}>{block.text}</p>}
        {block.items.length > 0 && <ul className={styles.cards}>{block.items.map((item, index) => <li key={index}><h3>{item.title}</h3>{item.text && <p>{item.text}</p>}</li>)}</ul>}</>;
    case "testimonials":
      return <>{heading}<ul className={styles.cards}>
        {block.reviews.map((review) => <li key={review.id}><blockquote>{review.comment}</blockquote>
          <p className={styles.author}><strong>{review.author}</strong><small><Star size={13} aria-hidden="true" /> {review.rating.toLocaleString("pt-BR")} de 5 · Avaliação feita no Zhivago</small></p></li>)}
        {block.items.map((item, index) => <li key={index}><blockquote>{item.text}</blockquote>
          <p className={styles.author}><strong>{item.author}</strong><small>Informado pela imobiliária</small></p></li>)}
      </ul></>;
    case "faq":
      return <>{heading}<div className={styles.faq}>{block.items.map((item, index) => <details key={index}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div></>;
    case "map": {
      const query = encodeURIComponent(block.address);
      return <>{heading}
        <p className={styles.address}>{block.address} <a href={`https://www.google.com/maps/search/?api=1&query=${query}`} target="_blank" rel="noopener noreferrer">Abrir no Google Maps<OpenNewWindow size={14} aria-hidden="true" /></a></p>
        <MapEmbed key={query} title={`Mapa: ${block.address}`} src={`https://maps.google.com/maps?q=${query}&t=&z=15&ie=UTF8&iwloc=&output=embed`} className={styles.map} /></>;
    }
    case "social":
      return <>{heading}<ul className={styles.social}>{block.links.map(({ network, url }) => <li key={network}><a href={url} target="_blank" rel="noopener noreferrer nofollow">{NETWORKS[network]}<OpenNewWindow size={14} aria-hidden="true" /></a></li>)}</ul></>;
    case "form":
      return <div className={styles.formBox}><div>{heading}{block.text && <p className={styles.text}>{block.text}</p>}</div><LeadForm organizationId={organizationId} consent={block.consent} /></div>;
  }
}
