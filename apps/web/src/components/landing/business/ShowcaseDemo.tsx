"use client";

import { useState } from "react";
import Image from "next/image";
import { Check } from "@/components/icons";
import { BLOCK_LABELS, resolveTheme, type BlockType, type TemplateKey } from "@/lib/showcase-api";
import { FONTS, themeStyle } from "@/lib/showcase-theme";
import shared from "../shared.module.css";
import { DEMO_AGENCY, DEMO_LISTINGS, TEMPLATES } from "./demo-data";
import { PHOTOS } from "../photos";
import styles from "./ShowcaseDemo.module.css";

const COLORS = [
  { value: null, label: "Cor do template" },
  { value: "#1d4a3a", label: "Verde" },
  { value: "#0b3a6f", label: "Azul" },
  { value: "#9a3412", label: "Terracota" },
];
const BLOCKS: BlockType[] = ["differentials", "gallery", "form"];
const LISTINGS = [DEMO_LISTINGS.piscina, DEMO_LISTINGS.jardim, DEMO_LISTINGS.sala];
const GALLERY = ["varanda", "sala", "fachada"] as const;

/** Prévia com o mesmo tema do produto (themeStyle/FONTS), sobre dados de exemplo. */
export function ShowcaseDemo({ qr }: { qr: { size: number; path: string } }) {
  const [templateKey, setTemplateKey] = useState<TemplateKey>("classico");
  const [color, setColor] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<BlockType[]>(["differentials"]);

  const template = TEMPLATES.find((item) => item.key === templateKey)!;
  const theme = resolveTheme(
    { template: templateKey, ...template.layout, primary: color, secondary: null, background: null, text: null },
    TEMPLATES,
  );
  const toggle = (block: BlockType) =>
    setBlocks((current) => (current.includes(block) ? current.filter((item) => item !== block) : [...current, block]));

  return (
    <div className={styles.demo}>
      <div className={styles.controls}>
        <fieldset>
          <legend>Template</legend>
          <div className={styles.templates}>
            {TEMPLATES.map((item) => (
              <button key={item.key} type="button" aria-pressed={item.key === templateKey} onClick={() => setTemplateKey(item.key)}>
                <span className={styles.swatch} style={{ background: item.colors.background }} aria-hidden="true">
                  <i style={{ background: item.colors.primary }} />
                  <i style={{ background: item.colors.text }} />
                </span>
                <span><strong>{item.name}</strong><small>{item.description}</small></span>
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Cor da marca</legend>
          <div className={styles.colors}>
            {COLORS.map((item) => (
              <button key={item.label} type="button" aria-pressed={item.value === color} aria-label={item.label} title={item.label}
                style={{ background: item.value ?? template.colors.primary }} onClick={() => setColor(item.value)}>
                {item.value === color && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Blocos da página</legend>
          <div className={styles.blocks}>
            {BLOCKS.map((block) => (
              <label key={block}>
                <input type="checkbox" checked={blocks.includes(block)} onChange={() => toggle(block)} />
                {BLOCK_LABELS[block]}
              </label>
            ))}
          </div>
          <p className={shared.note}>No editor há também banner, coleções, depoimentos, perguntas, mapa e redes sociais.</p>
        </fieldset>
      </div>

      <figure className={styles.preview}>
        <div className={styles.browser}>
          <p className={styles.address}><span aria-hidden="true" />zhivago.com.br/i/imobiliaria-horizonte</p>
          <div
            className={`${styles.page} ${FONTS[theme.font].className}`}
            style={themeStyle(theme)}
            data-align={theme.titleAlign}
            data-cover={theme.coverHeight}
            data-logo={theme.logoSize}
          >
            <p className={styles.brand}><b aria-hidden="true">IH</b>{DEMO_AGENCY}</p>
            <div className={styles.cover}>
              <Image src={DEMO_LISTINGS.piscina.image} placeholder="blur" alt="Casa com piscina, imóvel de exemplo na capa da vitrine" fill sizes="(max-width: 960px) 100vw, 760px" />
              <div>
                <p className={styles.coverTitle}>Encontre seu lugar.</p>
                <span className={styles.cta}>Ver imóveis</span>
              </div>
            </div>
            <div className={styles.content}>
              <p className={styles.heading}>Destaques</p>
              <ul className={styles.listings} data-layout={theme.featuredLayout}>
                {LISTINGS.map((listing) => (
                  <li key={listing.name}>
                    <Image src={listing.image} placeholder="blur" alt="" width={320} height={214} sizes="(max-width: 600px) 60vw, 260px" />
                    <span>{listing.name}</span>
                  </li>
                ))}
              </ul>
              {blocks.includes("differentials") && (
                <div className={styles.block}>
                  <p className={styles.heading}>Diferenciais</p>
                  <ul className={styles.diffs}><li>Atendimento no bairro</li><li>Visitas aos sábados</li><li>Apoio na documentação</li></ul>
                </div>
              )}
              {blocks.includes("gallery") && (
                <div className={styles.block}>
                  <p className={styles.heading}>Galeria</p>
                  <div className={styles.gallery}>
                    {GALLERY.map((name) => <Image key={name} src={PHOTOS[name]} placeholder="blur" alt="" width={320} height={200} sizes="260px" />)}
                  </div>
                </div>
              )}
              {blocks.includes("form") && (
                <div className={styles.block}>
                  <p className={styles.heading}>Encontre meu imóvel</p>
                  <div className={styles.form} aria-hidden="true"><span>Seu nome</span><span>Telefone</span><b className={styles.cta}>Enviar</b></div>
                </div>
              )}
            </div>
          </div>
        </div>
        <figcaption className={styles.share}>
          <svg viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`} role="img" aria-label="QR Code de exemplo" shapeRendering="crispEdges">
            <rect x="-2" y="-2" width={qr.size + 4} height={qr.size + 4} fill="#ffffff" />
            <path d={qr.path} fill="#12151c" />
          </svg>
          <div>
            <strong>Um endereço para divulgar</strong>
            <span>Copie o link ou baixe o QR Code para placas, cartões e redes. Você também pode criar um link por campanha.</span>
            <span className={shared.note}>Imobiliária, endereço e imóveis ilustrativos.</span>
          </div>
        </figcaption>
      </figure>
    </div>
  );
}
