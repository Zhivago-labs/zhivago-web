"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BadgeCheck, Clock, Mail, MapPin, MessageCircle, Pencil, Phone, Star } from "@/components/icons";
import { ShareButton } from "@/app/imobiliaria/[id]/ShareButton";
import { isCoreSection, SECTION_LABELS, type SectionType, type ShowcaseView as View, type ViewBlock } from "@/lib/showcase-api";
import { FONTS, themeStyle } from "@/lib/showcase-theme";
import { blockAnchor, ContentBlock, type ContentViewBlock } from "./Blocks";
import { CoverMedia } from "./CoverMedia";
import { ShowcaseListings } from "./ShowcaseListings";
import { trackShowcase } from "./track";
import styles from "./ShowcaseView.module.css";

/** Âncoras em português, estáveis para links de campanha (ex.: /i/santa-rosa#imoveis). */
export const SECTION_ANCHORS: Record<SectionType, string> = {
  hero: "inicio",
  featured: "destaques",
  catalog: "imoveis",
  about: "sobre",
  team: "equipe",
  contact: "contato",
};

/** Rótulos para o visitante (no painel o bloco de imóveis se chama “Catálogo”). */
const PUBLIC_LABELS: Record<SectionType, string> = { ...SECTION_LABELS, catalog: "Imóveis" };

export function whatsappHref(digits: string, name: string): string {
  return `https://wa.me/${digits}?text=${encodeURIComponent(`Olá! Vi a vitrine de ${name} no Zhivago e gostaria de informações sobre os imóveis.`)}`;
}

/**
 * Página da vitrine. A mesma renderização serve a página pública e a prévia do painel: com
 * `preview`, nada é contabilizado (o painel ainda envolve a prévia em `inert`, então nenhum link,
 * WhatsApp ou chat abre de verdade). O catálogo entra como `catalog` (busca no servidor na página
 * pública; amostra estática na prévia).
 */
export function ShowcaseView({
  view,
  catalog,
  preview = false,
  basePath,
  shareUrl,
  editHref,
  selectedId,
}: {
  view: View;
  catalog?: ReactNode;
  preview?: boolean;
  basePath?: string;
  shareUrl?: string;
  editHref?: string | null;
  /** Bloco em edição no painel. */
  selectedId?: string | null;
}) {
  const { organization: org, appearance: look, contact } = view;
  const name = org.name;
  const { theme } = view;
  const whatsapp = contact.whatsapp ? whatsappHref(contact.whatsapp, name) : null;
  const onWhatsApp = () => { if (!preview) trackShowcase(org.id, "whatsapp"); };
  const shows = (type: SectionType) => view.blocks.some((block) => block.type === type);
  const anchorOf = (block: ViewBlock) => (isCoreSection(block.type) ? SECTION_ANCHORS[block.type] : blockAnchor(block));
  // Banner não entra no menu: é chamada, não assunto da página.
  const navBlocks = view.blocks.filter((block) => block.type !== "hero" && block.type !== "banner");
  const labelOf = (block: ViewBlock) => (isCoreSection(block.type) ? PUBLIC_LABELS[block.type] : (block as ContentViewBlock).title);
  const mark = (block: { id: string }) => ({ "data-block-id": block.id, "data-selected": (preview && selectedId === block.id) || undefined });
  const hero = view.blocks.find((block) => block.type === "hero") ?? { id: "hero" };
  // As avaliações saem de “Sobre” quando já estão em Depoimentos.
  const reviewsElsewhere = view.blocks.some((block) => block.type === "testimonials" && block.reviews.length > 0);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  const since = new Date(org.since).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const cover = !!look.coverUrl || (look.coverKind === "video" && !!look.coverYoutubeId);
  const overlayText = cover && look.coverText;

  const ctaLabel = look.ctaLabel || (look.primaryAction === "whatsapp" ? "Falar no WhatsApp" : look.primaryAction === "contact" ? "Ver contatos" : "Ver imóveis");
  const primary = look.primaryAction === "whatsapp" && whatsapp ? (
    <a className={`${styles.primary} ${styles.primaryWhatsApp}`} href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp} onAuxClick={(e) => { if (e.button === 1) onWhatsApp(); }}>
      <MessageCircle size={18} aria-hidden="true" />{ctaLabel}
    </a>
  ) : look.primaryAction === "listings" ? (
    <a className={styles.primary} href={`#${shows("featured") && !shows("catalog") ? SECTION_ANCHORS.featured : SECTION_ANCHORS.catalog}`}>{ctaLabel}</a>
  ) : look.primaryAction === "contact" ? (
    <a className={styles.primary} href={`#${SECTION_ANCHORS.contact}`}>{ctaLabel}</a>
  ) : null;

  const heading = (
    <div className={styles.heading}>
      <h1 className={styles.title}>{look.title}</h1>
      {look.subtitle && <p className={styles.subtitle}>{look.subtitle}</p>}
    </div>
  );

  return (
    <div className={`${styles.root} ${FONTS[theme.font].className}`} style={themeStyle(theme)} data-preview={preview || undefined}
      data-template={theme.template} data-logo={theme.logoSize} data-align={theme.titleAlign} data-cover={theme.coverHeight}>
      <header id={SECTION_ANCHORS.hero} className={styles.hero} {...mark(hero)}>
        {cover ? (
          <div className={`${styles.cover} ${overlayText ? styles.coverWithText : ""}`}>
            <CoverMedia look={look} previews={view.previews} name={name} alt={overlayText ? "" : `Capa de ${name}`} preview={preview} />
            {overlayText && <div className={styles.coverOverlay}>{heading}</div>}
          </div>
        ) : (
          <div className={styles.coverEmpty} aria-hidden="true" />
        )}
        <div className={styles.identity}>
          <div className={styles.logo}>
            {org.logo ? <Image unoptimized src={org.logo} alt={`Logo de ${name}`} width={112} height={112} /> : <span aria-hidden="true">{initials}</span>}
          </div>
          <div className={styles.company}>
            {overlayText ? <p className={styles.companyName}>{name}{org.verified && <BadgeCheck size={16} aria-label="Imobiliária verificada" />}</p> : heading}
            {!overlayText && org.verified && <p className={styles.verified}><BadgeCheck size={15} aria-hidden="true" />Imobiliária verificada</p>}
            <p className={styles.meta}>
              <span>No Zhivago desde {since}</span>
              {org.responsible && <span>Responsável: <strong>{org.responsible.name}</strong></span>}
            </p>
          </div>
          <div className={styles.actions}>
            {primary}
            {!preview && <ShareButton title={name} url={shareUrl} className={styles.secondary} />}
            {editHref && <Link className={styles.edit} href={editHref}><Pencil size={14} aria-hidden="true" />Editar vitrine</Link>}
          </div>
        </div>
        {view.inventory.total === 0 && !primary && (
          <p className={styles.quietNote}>Ainda não há imóveis publicados nesta vitrine.</p>
        )}
      </header>

      {navBlocks.length > 1 && (
        <nav className={styles.anchors} aria-label={`Seções da página de ${name}`}>
          {navBlocks.map((block) => <a key={block.id} href={`#${anchorOf(block)}`}>{labelOf(block)}</a>)}
        </nav>
      )}

      {view.blocks.map((block) => {
        const { type } = block;
        if (type === "hero") return null;
        if (!isCoreSection(type)) return (
          <section key={block.id} id={blockAnchor(block)} className={styles.section} {...mark(block)} aria-labelledby={(block as ContentViewBlock).title ? `sc-${block.id}` : undefined}>
            <ContentBlock block={block as ContentViewBlock} previews={view.previews} headingId={`sc-${block.id}`} organizationId={org.id} basePath={basePath} onWhatsApp={onWhatsApp}
              ctaHref={(cta) => cta.target === "url" ? cta.url : cta.target === "whatsapp" ? whatsapp : cta.target === "form" ? "#encontre-meu-imovel" : `#${SECTION_ANCHORS[cta.target]}`} />
          </section>
        );
        if (type === "featured") return (
          <section key={block.id} {...mark(block)} id={SECTION_ANCHORS.featured} className={styles.section} aria-labelledby="sc-featured">
            <h2 id="sc-featured">Destaques</h2>
            <ShowcaseListings listings={view.featured} layout={theme.featuredLayout} label="Imóveis em destaque" priorityCount={preview ? 0 : 2} returnTo={() => basePath} />
          </section>
        );
        if (type === "catalog") return (
          <section key={block.id} {...mark(block)} id={SECTION_ANCHORS.catalog} className={styles.section} aria-labelledby="sc-catalog">
            <h2 id="sc-catalog">Imóveis</h2>
            {catalog}
          </section>
        );
        if (type === "about") return (
          <section key={block.id} {...mark(block)} id={SECTION_ANCHORS.about} className={styles.section} aria-labelledby="sc-about">
            <h2 id="sc-about">Sobre</h2>
            {org.description && <p className={styles.description}>{org.description}</p>}
            {view.areas.length > 0 && <>
              <h3 className={styles.subheading}>Áreas de atuação</h3>
              <ul className={styles.areas}>{view.areas.map((area) => <li key={area}>{area}</li>)}</ul>
            </>}
            {view.reviews.length > 0 && !reviewsElsewhere && <div className={styles.reviews}>
              <h3 className={styles.subheading}>Avaliações dos imóveis</h3>
              {view.reviews.map((review) => <article key={review.id}>
                <p><strong>{review.author}</strong> · <Star size={13} aria-hidden="true" /> {review.rating.toLocaleString("pt-BR")} / 5 · {review.listing.name}</p>
                {review.comment && <p>{review.comment}</p>}
              </article>)}
            </div>}
          </section>
        );
        if (type === "team") return (
          <section key={block.id} {...mark(block)} id={SECTION_ANCHORS.team} className={styles.section} aria-labelledby="sc-team">
            <h2 id="sc-team">Equipe</h2>
            <ul className={styles.team}>
              {view.team.map((member, index) => <li key={`${member.name}-${index}`}>
                {member.avatar ? <Image unoptimized src={member.avatar} alt="" width={56} height={56} loading="lazy" /> : <span className={styles.memberInitial} aria-hidden="true">{member.name[0]}</span>}
                <span className={styles.memberText}><strong>{member.name}</strong>{member.role && <small>{member.role}</small>}</span>
              </li>)}
            </ul>
          </section>
        );
        return (
          <section key={block.id} {...mark(block)} id={SECTION_ANCHORS.contact} className={styles.section} aria-labelledby="sc-contact">
            <h2 id="sc-contact">Contato</h2>
            <ul className={styles.contact}>
              {whatsapp && <li><a className={styles.channel} href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp} onAuxClick={(e) => { if (e.button === 1) onWhatsApp(); }}><MessageCircle size={18} aria-hidden="true" />WhatsApp</a></li>}
              {contact.phone && <li><a className={styles.channel} href={`tel:${contact.phone.replace(/[^+\d]/g, "")}`}><Phone size={18} aria-hidden="true" />{contact.phone}</a></li>}
              {contact.email && <li><a className={styles.channel} href={`mailto:${contact.email}`}><Mail size={18} aria-hidden="true" />{contact.email}</a></li>}
            </ul>
            {contact.businessHours && <p className={styles.contactLine}><Clock size={16} aria-hidden="true" />Atendimento: {contact.businessHours}</p>}
            {contact.location && <p className={styles.contactLine}><MapPin size={16} aria-hidden="true" />{contact.location}</p>}
            {view.inventory.total > 0 && <p className={styles.contactHint}>Para conversar sobre um imóvel específico, abra o anúncio e use “Conversar com o anunciante”.</p>}
          </section>
        );
      })}

      {whatsapp && !preview && (
        <div className={styles.mobileContact}>
          <a className={`${styles.primary} ${styles.mobileBar}`} href={whatsapp} target="_blank" rel="noopener noreferrer" onClick={onWhatsApp}>
            <MessageCircle size={18} aria-hidden="true" />Falar no WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
