"use client";

import { useRef, type ReactNode } from "react";
import type { Listing } from "@zhivago/shared";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "@/components/icons";
import type { BannerTarget, BlockData, BlockType, ContentBlock, GalleryItem, ShowcaseEditorData, SocialNetwork } from "@/lib/showcase-api";
import { ListingPicker, type ListingNames } from "./ListingPicker";
import { YoutubeField } from "./YoutubeField";
import styles from "./ShowcaseEditor.module.css";

/** Biblioteca de “+ Adicionar seção”: descrição e conteúdo inicial de cada bloco. */
export const BLOCK_LIBRARY: { [T in BlockType]: { hint: string; once?: boolean; empty: () => BlockData[T] } } = {
  banner: { hint: "Chamada em destaque, com foto e botão.", empty: () => ({ title: "", text: "", imageUrl: null, ctaLabel: "Saiba mais", ctaTarget: "catalog", ctaUrl: null }) },
  collection: { hint: "Imóveis por categoria, cidade, bairro ou escolhidos à mão.", empty: () => ({ title: "", source: "filter", modality: null, propertyType: null, city: null, district: null, listingIds: [], layout: "grid" }) },
  gallery: { hint: "Fotos e vídeos do YouTube.", empty: () => ({ title: "", items: [] }) },
  differentials: { hint: "Por que escolher a sua imobiliária.", empty: () => ({ title: "", text: "", items: [{ title: "", text: "" }] }) },
  testimonials: { hint: "Avaliações do Zhivago e relatos de clientes.", empty: () => ({ title: "", showReviews: true, items: [] }) },
  faq: { hint: "Perguntas e respostas que abrem ao clicar.", empty: () => ({ title: "", items: [{ question: "", answer: "" }] }) },
  map: { hint: "Localização da imobiliária no Google Maps.", empty: () => ({ title: "", address: null }) },
  social: { hint: "Instagram, Facebook, YouTube, TikTok e LinkedIn.", empty: () => ({ title: "", links: { instagram: null, facebook: null, youtube: null, tiktok: null, linkedin: null } }) },
  form: { hint: "O visitante conta o que procura e vira contato no CRM.", once: true, empty: () => ({ title: "", text: "" }) },
};

const TITLE_DEFAULTS: Record<BlockType, string> = {
  banner: "Ex.: Condições especiais em dezembro", collection: "Seleção de imóveis", gallery: "Galeria", differentials: "Por que escolher a gente",
  testimonials: "O que dizem os clientes", faq: "Perguntas frequentes", map: "Onde estamos", social: "Redes sociais", form: "Encontre meu imóvel",
};
const TARGETS: [BannerTarget, string][] = [["none", "Sem botão"], ["catalog", "Ver os imóveis"], ["whatsapp", "Abrir o WhatsApp"], ["form", "Ir para o formulário"], ["contact", "Ir para o contato"], ["url", "Abrir um link"]];
const SOCIALS: [SocialNetwork, string, string][] = [
  ["instagram", "Instagram", "https://www.instagram.com/sua-imobiliaria"], ["facebook", "Facebook", "https://www.facebook.com/sua-imobiliaria"],
  ["youtube", "YouTube", "https://www.youtube.com/@sua-imobiliaria"], ["tiktok", "TikTok", "https://www.tiktok.com/@sua-imobiliaria"], ["linkedin", "LinkedIn", "https://www.linkedin.com/company/sua-imobiliaria"],
];

export type EditorTools = {
  organizationId: string;
  options: ShowcaseEditorData["options"];
  publicLocation: string | null;
  names: ListingNames;
  onSeen: (listing: Listing) => void;
  busy: string | null;
  /** Envia a imagem e devolve o endereço dela (nulo se falhar; o erro aparece no editor). */
  sendImage: (key: string, file: File | undefined) => Promise<string | null>;
};

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <label className={styles.field}><span className={styles.label}>{label}</span>{children}{hint && <span className={styles.hint}>{hint}</span>}</label>;
}

export function ImageButton({ id, label, tools, disabled, onSent }: { id: string; label: string; tools: Pick<EditorTools, "busy" | "sendImage">; disabled?: boolean; onSent: (url: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return <>
    <button type="button" className={styles.secondary} disabled={!!tools.busy || disabled} onClick={() => input.current?.click()}><ImagePlus size={16} />{tools.busy === id ? "Enviando…" : label}</button>
    <input ref={input} type="file" accept="image/*" hidden onChange={(e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      void tools.sendImage(id, file).then((url) => { if (url) onSent(url); });
    }} />
  </>;
}

/** Lista de itens repetidos (perguntas, depoimentos, fotos): adicionar, mover e remover. */
function Items<T>({ items, max, noun, add, onChange, children }: {
  items: T[];
  max: number;
  noun: string;
  add?: { label: string; create: () => T };
  onChange: (items: T[]) => void;
  children: (item: T, set: (patch: Partial<T>) => void, index: number) => ReactNode;
}) {
  const move = (index: number, to: number) => { const next = [...items]; [next[index], next[to]] = [next[to]!, next[index]!]; onChange(next); };
  return <>
    {items.length > 0 && <ol className={styles.itemList}>{items.map((item, index) => (
      <li key={index}>
        <div className={styles.itemHead}>
          <strong>{noun} {index + 1}</strong>
          <span className={styles.orderActions}>
            <button type="button" aria-label={`Mover ${noun.toLowerCase()} ${index + 1} para cima`} disabled={index === 0} onClick={() => move(index, index - 1)}><ArrowUp size={15} /></button>
            <button type="button" aria-label={`Mover ${noun.toLowerCase()} ${index + 1} para baixo`} disabled={index === items.length - 1} onClick={() => move(index, index + 1)}><ArrowDown size={15} /></button>
            <button type="button" aria-label={`Remover ${noun.toLowerCase()} ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))}><Trash2 size={15} /></button>
          </span>
        </div>
        {children(item, (patch) => onChange(items.map((other, i) => (i === index ? { ...other, ...patch } : other))), index)}
      </li>
    ))}</ol>}
    {add && <button type="button" className={styles.secondary} disabled={items.length >= max} onClick={() => onChange([...items, add.create()])}><Plus size={16} />{add.label} ({items.length}/{max})</button>}
  </>;
}

/** Campos do bloco escolhido. `patch` recebe só o que mudou. */
export function BlockEditor({ block, tools, patch }: { block: ContentBlock; tools: EditorTools; patch: (data: Partial<BlockData[BlockType]>) => void }) {
  const set = <T extends BlockType>(data: Partial<BlockData[T]>) => patch(data as Partial<BlockData[BlockType]>);
  const title = (
    <Field label="Título">
      <input className={styles.input} maxLength={80} placeholder={TITLE_DEFAULTS[block.type]} value={block.data.title} onChange={(e) => patch({ title: e.target.value })} />
    </Field>
  );
  const text = (value: string, max: number, onChange: (value: string) => void, label = "Texto", placeholder?: string) => (
    <Field label={label}><textarea className={styles.textarea} rows={3} maxLength={max} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} /></Field>
  );

  switch (block.type) {
    case "banner": {
      const { data } = block;
      return <div className={styles.group}>
        {title}
        {text(data.text, 300, (value) => set<"banner">({ text: value }))}
        <div className={styles.field}>
          <span className={styles.label}>Foto de fundo (opcional)</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {data.imageUrl && <img className={styles.thumb} src={data.imageUrl} alt="" />}
          <span className={styles.inline}>
            <ImageButton id={block.id} label={data.imageUrl ? "Trocar foto" : "Enviar foto"} tools={tools} onSent={(url) => set<"banner">({ imageUrl: url })} />
            {data.imageUrl && <button type="button" className={styles.ghost} onClick={() => set<"banner">({ imageUrl: null })}><Trash2 size={16} />Remover</button>}
          </span>
        </div>
        <Field label="Ao clicar no botão">
          <select className={styles.input} value={data.ctaTarget} onChange={(e) => set<"banner">({ ctaTarget: e.target.value as BannerTarget })}>{TARGETS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select>
        </Field>
        {data.ctaTarget !== "none" && <Field label="Texto do botão" hint="O botão só aparece se o destino existir na página.">
          <input className={styles.input} maxLength={40} value={data.ctaLabel} onChange={(e) => set<"banner">({ ctaLabel: e.target.value })} />
        </Field>}
        {data.ctaTarget === "url" && <Field label="Link" hint="Endereço completo, começando com https://.">
          <input className={styles.input} type="url" inputMode="url" maxLength={500} placeholder="https://…" value={data.ctaUrl ?? ""} onChange={(e) => set<"banner">({ ctaUrl: e.target.value.trim() || null })} />
        </Field>}
      </div>;
    }
    case "collection": {
      const { data } = block;
      // Um bairro que saiu dos anúncios continua na lista enquanto estiver escolhido.
      const withCurrent = (list: string[], current: string | null) => (current && !list.includes(current) ? [current, ...list] : list);
      return <div className={styles.group}>
        {title}
        <div className={styles.choiceOptions} role="group" aria-label="Como escolher os imóveis">
          {([["filter", "Por filtro"], ["manual", "Escolher à mão"]] as const).map(([value, name]) => (
            <label key={value}><input type="radio" name={`source-${block.id}`} checked={data.source === value} onChange={() => set<"collection">({ source: value })} /><span>{name}</span></label>
          ))}
        </div>
        {data.source === "manual"
          ? <ListingPicker organizationId={tools.organizationId} selected={data.listingIds} max={12} names={tools.names} onSeen={tools.onSeen} onChange={(listingIds) => set<"collection">({ listingIds })} />
          : <>
            <Field label="Categoria"><select className={styles.input} value={data.modality ?? ""} onChange={(e) => set<"collection">({ modality: (e.target.value || null) as typeof data.modality })}><option value="">Todas</option><option value="venda">Venda</option><option value="aluguel">Aluguel</option><option value="temporada">Temporada</option></select></Field>
            <Field label="Tipo"><select className={styles.input} value={data.propertyType ?? ""} onChange={(e) => set<"collection">({ propertyType: (e.target.value || null) as typeof data.propertyType })}><option value="">Todos</option><option value="casa">Casa</option><option value="apartamento">Apartamento</option></select></Field>
            <Field label="Cidade"><select className={styles.input} value={data.city ?? ""} onChange={(e) => set<"collection">({ city: e.target.value || null })}><option value="">Todas</option>{withCurrent(tools.options.cities, data.city).map((city) => <option key={city}>{city}</option>)}</select></Field>
            <Field label="Bairro" hint="Cidades e bairros vêm dos seus imóveis publicados. Mostra os 12 mais recentes e se atualiza sozinha."><select className={styles.input} value={data.district ?? ""} onChange={(e) => set<"collection">({ district: e.target.value || null })}><option value="">Todos</option>{withCurrent(tools.options.districts, data.district).map((district) => <option key={district}>{district}</option>)}</select></Field>
          </>}
        <Field label="Mostrar em"><select className={styles.input} value={data.layout} onChange={(e) => set<"collection">({ layout: e.target.value as typeof data.layout })}><option value="grid">Grade</option><option value="list">Lista</option><option value="carousel">Carrossel</option></select></Field>
      </div>;
    }
    case "gallery": {
      const { items } = block.data;
      const add = (item: GalleryItem) => set<"gallery">({ items: [...items, item] });
      return <div className={styles.group}>
        {title}
        <Items items={items} max={12} noun="Item" onChange={(next) => set<"gallery">({ items: next })}>
          {(item, change) => <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.thumb} src={item.kind === "image" ? item.url : `https://i.ytimg.com/vi/${item.youtubeId}/hqdefault.jpg`} alt="" />
            <Field label="Legenda (opcional)"><input className={styles.input} maxLength={120} value={item.caption} onChange={(e) => change({ caption: e.target.value })} /></Field>
          </>}
        </Items>
        {items.length < 12 && <>
          <span className={styles.inline}><ImageButton id={block.id} label={`Adicionar foto (${items.length}/12)`} tools={tools} onSent={(url) => add({ kind: "image", url, caption: "" })} /></span>
          <YoutubeField key={items.length} value={null} onChange={(id) => { if (id) add({ kind: "youtube", youtubeId: id, caption: "" }); }} label="Adicionar vídeo do YouTube" hint="Cole o link: o vídeo entra na lista e só carrega quando o visitante clicar." />
        </>}
      </div>;
    }
    case "differentials":
      return <div className={styles.group}>
        {title}
        {text(block.data.text, 1500, (value) => set<"differentials">({ text: value }), "Apresentação (opcional)")}
        <Items items={block.data.items} max={8} noun="Diferencial" add={{ label: "Adicionar diferencial", create: () => ({ title: "", text: "" }) }} onChange={(items) => set<"differentials">({ items })}>
          {(item, change) => <>
            <Field label="Nome"><input className={styles.input} maxLength={60} placeholder="Ex.: Atendimento até as 20h" value={item.title} onChange={(e) => change({ title: e.target.value })} /></Field>
            <Field label="Explicação"><input className={styles.input} maxLength={200} value={item.text} onChange={(e) => change({ text: e.target.value })} /></Field>
          </>}
        </Items>
      </div>;
    case "testimonials":
      return <div className={styles.group}>
        {title}
        <label className={styles.check}>
          <input type="checkbox" checked={block.data.showReviews} onChange={(e) => set<"testimonials">({ showReviews: e.target.checked })} />
          <span>Mostrar as avaliações feitas no Zhivago <small>As mais recentes com comentário, sem edição.</small></span>
        </label>
        <Items items={block.data.items} max={8} noun="Depoimento" add={{ label: "Adicionar depoimento", create: () => ({ author: "", text: "" }) }} onChange={(items) => set<"testimonials">({ items })}>
          {(item, change) => <>
            <Field label="Cliente"><input className={styles.input} maxLength={60} value={item.author} onChange={(e) => change({ author: e.target.value })} /></Field>
            {text(item.text, 400, (value) => change({ text: value }), "Depoimento")}
          </>}
        </Items>
        <p className={styles.hint}>Os digitados aqui aparecem como “Informado pela imobiliária”. Publique só relatos reais, com autorização do cliente.</p>
      </div>;
    case "faq":
      return <div className={styles.group}>
        {title}
        <Items items={block.data.items} max={12} noun="Pergunta" add={{ label: "Adicionar pergunta", create: () => ({ question: "", answer: "" }) }} onChange={(items) => set<"faq">({ items })}>
          {(item, change) => <>
            <Field label="Pergunta"><input className={styles.input} maxLength={160} value={item.question} onChange={(e) => change({ question: e.target.value })} /></Field>
            {text(item.answer, 1000, (value) => change({ answer: value }), "Resposta")}
          </>}
        </Items>
      </div>;
    case "map":
      return <div className={styles.group}>
        {title}
        <Field label="Endereço que o público verá" hint={tools.publicLocation ? `Vazio = ${tools.publicLocation}. O que você digitar aqui fica público.` : "O que você digitar aqui fica público."}>
          <input className={styles.input} maxLength={200} placeholder="Rua, número, bairro, cidade" value={block.data.address ?? ""} onChange={(e) => set<"map">({ address: e.target.value || null })} />
        </Field>
      </div>;
    case "social": {
      const { links } = block.data;
      return <div className={styles.group}>
        {title}
        {SOCIALS.map(([network, name, placeholder]) => (
          <Field key={network} label={name}><input className={styles.input} type="url" inputMode="url" maxLength={500} placeholder={placeholder} value={links[network] ?? ""} onChange={(e) => set<"social">({ links: { ...links, [network]: e.target.value.trim() || null } })} /></Field>
        ))}
      </div>;
    }
    case "form":
      return <div className={styles.group}>
        {title}
        {text(block.data.text, 300, (value) => set<"form">({ text: value }), "Texto (opcional)", "Conte o que procura e a nossa equipe retorna.")}
        <p className={styles.hint}>O pedido chega em Contatos, no CRM, sem responsável: a gestão recebe um aviso e escolhe quem atende. O visitante precisa autorizar o contato para enviar.</p>
      </div>;
  }
}
