"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Listing } from "@zhivago/shared";
import {
  AlertTriangle, ArrowDown, ArrowUp, Check, Copy, Eye, EyeOff, ImagePlus, Monitor, OpenNewWindow, Phone as PhoneIcon,
  RotateCcw, Save, Send, Smartphone, Trash2,
} from "@/components/icons";
import { authFetch } from "@/lib/browser-token";
import { getPublicApiUrl } from "@/lib/public-api";
import type { CatalogSearchResult } from "@/lib/catalog";
import { catalogRegion } from "@/lib/catalog-region";
import {
  accentTextColor, normalizeSlug, SECTION_LABELS,
  type SectionType, type ShowcaseConfig, type ShowcaseEditorData, type ShowcaseStats, type ShowcaseView as View,
} from "@/lib/showcase-api";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import { ScaledPreview } from "./ScaledPreview";
import { ShowcaseView } from "./ShowcaseView";
import styles from "./ShowcaseEditor.module.css";

type Tab = "aparencia" | "secoes" | "divulgacao";
type Problem = { message: string; field?: string | null; conflict?: boolean };
const MAX_BYTES = 20 * 1024 * 1024;

const TAB_OF_FIELD = (field?: string | null): Tab | null =>
  !field ? null : field === "slug" ? "divulgacao" : field.startsWith("appearance") ? "aparencia" : "secoes";

/**
 * Prévia ao vivo: a página que o servidor montou para o rascunho SALVO, com as mudanças ainda não
 * salvas aplicadas por cima seguindo as mesmas regras (bloco vazio some, ação principal só se existir).
 */
function localView(data: ShowcaseEditorData, config: ShowcaseConfig, featuredCards: Map<string, Listing>): View {
  const base = data.preview;
  const org = data.organization;
  const look = config.appearance;
  const featured = config.featuredListingIds.map((id) => featuredCards.get(id)).filter((l): l is Listing => !!l);
  const members = new Map(data.options.members.map((m) => [m.id, m]));
  const team = config.teamMemberIds.map((id) => members.get(id)).filter((m) => !!m).map((m) => ({ name: m!.name, avatar: m!.avatar, role: m!.role }));
  const hasChannel = !!(base.contact.whatsapp || base.contact.phone || base.contact.email);
  const nonEmpty: Record<SectionType, boolean> = {
    hero: true,
    featured: featured.length > 0,
    catalog: base.inventory.total > 0,
    about: !!(org.description?.trim() || config.areas.length || base.reviews.length),
    team: team.length > 0,
    contact: hasChannel || !!base.contact.businessHours,
  };
  const sections = config.sections.filter((s) => s.visible && nonEmpty[s.type]).map((s) => s.type);
  let primaryAction: View["appearance"]["primaryAction"] = look.primaryAction;
  if (primaryAction === "whatsapp" && !base.contact.whatsapp) primaryAction = "listings";
  if (primaryAction === "listings" && !sections.includes("catalog") && !sections.includes("featured")) primaryAction = hasChannel ? (base.contact.whatsapp ? "whatsapp" : "contact") : null;
  if (primaryAction === "contact" && !sections.includes("contact")) primaryAction = null;
  return {
    ...base,
    organization: { ...base.organization, responsible: look.showResponsible ? org.responsible : null },
    appearance: {
      ...look,
      title: look.title?.trim() || org.name,
      subtitle: look.subtitle?.trim() || org.publicLocation || null,
      ctaLabel: look.ctaLabel?.trim() || null,
      primaryAction,
    },
    sections,
    featured,
    team,
    areas: config.areas,
  };
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function ShowcaseEditor({ initial, token, origin }: { initial: ShowcaseEditorData; token: string; origin: string }) {
  const [data, setData] = useState(initial);
  const [config, setConfig] = useState(initial.draft);
  const [slug, setSlug] = useState(initial.slug ?? "");
  const [tab, setTab] = useState<Tab>("aparencia");
  const [mode, setMode] = useState<"editar" | "visualizar">("editar");
  const [device, setDevice] = useState<"desktop" | "celular">("desktop");
  const [busy, setBusy] = useState<null | "save" | "publish" | "discard" | "cover" | "coverMobile" | "reload">(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [openSection, setOpenSection] = useState<SectionType | null>(null);
  const [areaInput, setAreaInput] = useState("");
  const [copied, setCopied] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const [catalogSample, setCatalogSample] = useState<Listing[]>([]);
  const [featuredCards, setFeaturedCards] = useState(() => new Map(initial.preview.featured.map((l) => [l.id, l])));
  const coverInput = useRef<HTMLInputElement>(null);
  const coverMobileInput = useRef<HTMLInputElement>(null);
  const discardDialog = useRef<HTMLDialogElement>(null);

  const dirty = !sameJson(config, data.draft) || (slug.trim() ? normalizeSlug(slug) : "") !== (data.slug ?? "");
  const status = dirty ? "Alterações não salvas" : data.state === "PUBLISHED" ? "Publicado" : data.state === "NEVER_SAVED" ? "Apresentação padrão (nunca salva)" : data.state === "DRAFT_SAVED" ? "Rascunho salvo — não publicado" : "Rascunho salvo — nunca publicado";
  const statusTone = dirty ? styles.toneWarn : data.state === "PUBLISHED" ? styles.toneOk : styles.toneInfo;
  const view = useMemo(() => localView(data, config, featuredCards), [data, config, featuredCards]);
  const org = data.organization;
  const publicPath = data.slugLocked && data.slug ? `/i/${data.slug}` : data.fallbackPath;
  const publicUrl = publicPath ? origin + publicPath : null;
  const look = config.appearance;
  const whatsappOk = !!data.preview.contact.whatsapp;

  useUnsavedChanges(dirty, "Há alterações não salvas na vitrine. Sair sem salvar o rascunho?");

  // Amostra do catálogo para a prévia (anúncios públicos da empresa; a página real pagina no servidor).
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${getPublicApiUrl()}/catalog/search?imobiliaria=${org.id}&porPagina=6`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => { if (body?.listings) setCatalogSample(body.listings); })
      .catch(() => {});
    return () => controller.abort();
  }, [org.id]);

  useEffect(() => {
    const dialog = discardDialog.current;
    if (!dialog) return;
    if (confirmDiscard && !dialog.open) dialog.showModal();
    if (!confirmDiscard && dialog.open) dialog.close();
  }, [confirmDiscard]);

  const update = (patch: Partial<ShowcaseConfig>) => { setConfig((c) => ({ ...c, ...patch })); setNotice(""); };
  const setLook = (patch: Partial<ShowcaseConfig["appearance"]>) => update({ appearance: { ...config.appearance, ...patch } });

  function adopt(next: ShowcaseEditorData, message: string) {
    setData(next);
    setConfig(next.draft);
    setSlug(next.slug ?? "");
    setFeaturedCards(new Map(next.preview.featured.map((listing) => [listing.id, listing])));
    setProblem(null);
    setNotice(message);
  }

  async function request(path: string, method: string, body?: unknown): Promise<ShowcaseEditorData | null> {
    const response = await authFetch(`${getPublicApiUrl()}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => null);
    if (!response) { setProblem({ message: "Sem conexão. Suas alterações continuam na tela; tente de novo." }); return null; }
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      const field = json?.field ?? null;
      setProblem({ message: json?.error || "Não foi possível concluir. Suas alterações continuam na tela.", field, conflict: json?.code === "VERSION_CONFLICT" });
      const target = TAB_OF_FIELD(field);
      if (target) { setTab(target); setMode("editar"); }
      return null;
    }
    return json as ShowcaseEditorData;
  }

  async function save(): Promise<ShowcaseEditorData | null> {
    setBusy("save");
    setProblem(null);
    const next = await request("/organizations/showcase/draft", "PUT", { config, slug: slug.trim() || null, baseVersion: data.draftVersion });
    setBusy(null);
    if (next) adopt(next, "Rascunho salvo. Ainda não aparece para o público.");
    return next;
  }

  async function publish() {
    let version = data.draftVersion;
    if (dirty || data.state === "NEVER_SAVED") {
      const saved = await save();
      if (!saved) return;
      version = saved.draftVersion;
    }
    setBusy("publish");
    const next = await request("/organizations/showcase/publish", "POST", { baseVersion: version });
    setBusy(null);
    if (next) adopt(next, "Publicado! A página pública já mostra esta versão.");
  }

  async function discard() {
    setConfirmDiscard(false);
    if (data.state === "PUBLISHED" || data.state === "NEVER_SAVED") {
      // Nada salvo além do publicado: só desfaz o que está na tela.
      setConfig(data.draft);
      setFeaturedCards(new Map(data.preview.featured.map((listing) => [listing.id, listing])));
      setSlug(data.slug ?? "");
      setProblem(null);
      setNotice("Alterações descartadas.");
      return;
    }
    setBusy("discard");
    const next = await request("/organizations/showcase/discard", "POST", { baseVersion: data.draftVersion });
    setBusy(null);
    if (next) adopt(next, data.published ? "Rascunho descartado: voltou à versão publicada." : "Rascunho descartado: voltou à apresentação padrão.");
  }

  async function reloadCurrent() {
    setBusy("reload");
    const fresh = await request("/organizations/showcase", "GET");
    setBusy(null);
    if (fresh) adopt(fresh, "Versão atual carregada.");
  }

  async function upload(kind: "cover" | "coverMobile", file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setProblem({ message: "Escolha um arquivo de imagem (JPG, PNG ou WebP).", field: "appearance.coverUrl" });
    if (file.size > MAX_BYTES) return setProblem({ message: "Imagem muito grande. O limite é 20 MB.", field: "appearance.coverUrl" });
    setBusy(kind);
    setProblem(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await authFetch(`${getPublicApiUrl()}/users/me/showcase/image?kind=cover`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.url) throw new Error(json?.error || "Não foi possível enviar a imagem.");
      setLook(kind === "cover" ? { coverUrl: json.url } : { coverMobileUrl: json.url });
    } catch (error) {
      setProblem({ message: error instanceof Error ? error.message : "Erro de conexão.", field: "appearance.coverUrl" });
    } finally {
      setBusy(null);
    }
  }

  function moveSection(index: number, to: number) {
    if (index < 1 || to < 1 || to >= config.sections.length) return; // a apresentação fica no topo
    const next = [...config.sections];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item!);
    update({ sections: next });
  }

  function toggleListing(id: string) {
    const list = config.featuredListingIds;
    if (list.includes(id)) update({ featuredListingIds: list.filter((x) => x !== id) });
    else if (list.length < 6) update({ featuredListingIds: [...list, id] });
  }
  function moveFeatured(index: number, delta: number) {
    const list = [...config.featuredListingIds];
    const to = index + delta;
    if (to < 0 || to >= list.length) return;
    [list[index], list[to]] = [list[to]!, list[index]!];
    update({ featuredListingIds: list });
  }
  function addArea() {
    const value = areaInput.trim().replace(/[<>]/g, "");
    if (value.length < 2 || config.areas.includes(value) || config.areas.length >= 12) return;
    update({ areas: [...config.areas, value.slice(0, 60)] });
    setAreaInput("");
  }
  async function copyLink() {
    if (!publicUrl) return;
    try { await navigator.clipboard.writeText(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setCopied(false); }
  }

  const fieldError = (prefix: string) => problem?.field?.startsWith(prefix) ? <p className={styles.fieldError} role="alert">{problem.message}</p> : null;
  const unavailable = new Set(data.preview.featuredUnavailableIds);
  const ctaPlaceholder = look.primaryAction === "whatsapp" ? "Falar no WhatsApp" : "Ver imóveis";
  const accentText = look.accentColor ? accentTextColor(look.accentColor) : null;

  // ── Controles ────────────────────────────────────────────────────────────────────────────────
  const appearanceTab = (
    <div className={styles.group}>
      <fieldset className={styles.field}>
        <legend>Logo</legend>
        <div className={styles.logoRow}>
          <span className={styles.logoBox}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {org.logo ? <img src={org.logo} alt="" /> : org.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
          </span>
          <p className={styles.hint}>O logo é o mesmo de <Link href="/configuracoes/imobiliaria">Configurações › Imobiliária</Link> e muda a página na hora, sem esperar publicação.</p>
        </div>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Capa</legend>
        {look.coverUrl ? (
          <>
            <button type="button" className={styles.focusPicker} aria-label="Toque na imagem para escolher o ponto principal da capa"
              onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                setLook({ coverFocusX: Math.round(((event.clientX - box.left) / box.width) * 100), coverFocusY: Math.round(((event.clientY - box.top) / box.height) * 100) });
              }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={look.coverUrl} alt="" />
              <span className={styles.focusDot} style={{ left: `${look.coverFocusX}%`, top: `${look.coverFocusY}%` }} aria-hidden="true" />
            </button>
            <p className={styles.hint}>Toque na imagem (ou use os controles) para marcar o ponto que não pode ser cortado.</p>
            <div className={styles.inline}>
              <label className={styles.range}>Horizontal<input type="range" min={0} max={100} value={look.coverFocusX} onChange={(e) => setLook({ coverFocusX: Number(e.target.value) })} /></label>
              <label className={styles.range}>Vertical<input type="range" min={0} max={100} value={look.coverFocusY} onChange={(e) => setLook({ coverFocusY: Number(e.target.value) })} /></label>
            </div>
          </>
        ) : <p className={styles.hint}>Sem capa, a página mostra uma faixa na cor de destaque.</p>}
        <div className={styles.inline}>
          <button type="button" className={styles.secondary} disabled={!!busy} onClick={() => coverInput.current?.click()}><ImagePlus size={16} />{busy === "cover" ? "Enviando…" : look.coverUrl ? "Trocar capa" : "Enviar capa"}</button>
          {look.coverUrl && <button type="button" className={styles.ghost} disabled={!!busy} onClick={() => setLook({ coverUrl: null, coverMobileUrl: null })}><Trash2 size={16} />Remover</button>}
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={look.coverText} onChange={(e) => setLook({ coverText: e.target.checked })} disabled={!look.coverUrl} />
          Escrever o título sobre a capa
        </label>
        <p className={styles.hint}>Desmarque se a imagem já traz texto ou logotipo: a capa aparece limpa e o título fica abaixo dela.</p>
        {look.coverUrl && <>
          <p className={styles.subLabel}>Capa para celular (opcional)</p>
          <div className={styles.inline}>
            <button type="button" className={styles.secondary} disabled={!!busy} onClick={() => coverMobileInput.current?.click()}><ImagePlus size={16} />{busy === "coverMobile" ? "Enviando…" : look.coverMobileUrl ? "Trocar capa do celular" : "Enviar capa do celular"}</button>
            {look.coverMobileUrl && <button type="button" className={styles.ghost} onClick={() => setLook({ coverMobileUrl: null })}><Trash2 size={16} />Usar a mesma</button>}
          </div>
        </>}
        {fieldError("appearance.cover")}
        <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => { void upload("cover", e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={coverMobileInput} type="file" accept="image/*" hidden onChange={(e) => { void upload("coverMobile", e.target.files?.[0]); e.target.value = ""; }} />
      </fieldset>

      <label className={styles.field}>
        <span className={styles.label}>Título</span>
        <input className={styles.input} maxLength={120} placeholder={org.name} value={look.title ?? ""} onChange={(e) => setLook({ title: e.target.value || null })} />
        <span className={styles.hint}>Vazio = nome da imobiliária.</span>
        {fieldError("appearance.title")}
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Subtítulo</span>
        <input className={styles.input} maxLength={200} placeholder={org.publicLocation || "Ex.: Venda e aluguel em Ipatinga e região"} value={look.subtitle ?? ""} onChange={(e) => setLook({ subtitle: e.target.value || null })} />
        {fieldError("appearance.subtitle")}
      </label>

      {org.responsible && <fieldset className={styles.field}>
        <legend>Responsável</legend>
        <label className={styles.check}>
          <input type="checkbox" checked={look.showResponsible} onChange={(e) => setLook({ showResponsible: e.target.checked })} />
          <span>Mostrar o nome do responsável no topo <small>{org.responsible.name}</small></span>
        </label>
        <p className={styles.hint}>Vale só para o topo da página. Para tirar a pessoa também da lista da equipe, use Seções › Equipe.</p>
      </fieldset>}

      <fieldset className={styles.field}>
        <legend>Cor de destaque</legend>
        <div className={styles.inline}>
          <input type="color" aria-label="Escolher cor de destaque" value={look.accentColor ?? "#e61e4d"} onChange={(e) => setLook({ accentColor: e.target.value })} className={styles.color} />
          <span className={styles.swatch} style={look.accentColor ? { background: look.accentColor, color: accentText! } : undefined}>{look.accentColor ? "Botão de exemplo" : "Padrão do Zhivago"}</span>
          {look.accentColor && <button type="button" className={styles.ghost} onClick={() => setLook({ accentColor: null })}>Usar padrão</button>}
        </div>
        <p className={styles.hint}>O texto sobre a cor fica branco ou preto automaticamente, sempre com contraste de leitura (WCAG AA).</p>
      </fieldset>

      <fieldset className={styles.field}>
        <legend>Botão principal</legend>
        <div className={styles.radios}>
          <label className={styles.check}><input type="radio" name="primary" checked={look.primaryAction === "listings"} onChange={() => setLook({ primaryAction: "listings" })} />Ver imóveis</label>
          <label className={styles.check}><input type="radio" name="primary" checked={look.primaryAction === "whatsapp"} disabled={!whatsappOk && look.primaryAction !== "whatsapp"} onChange={() => setLook({ primaryAction: "whatsapp" })} />Abrir o WhatsApp</label>
        </div>
        {!whatsappOk && <p className={styles.hint}>Para usar o WhatsApp, cadastre o WhatsApp comercial em <Link href="/configuracoes/imobiliaria">Configurações</Link>.</p>}
        <p className={styles.hint}>O chat interno é por imóvel: o visitante conversa a partir de cada anúncio, e o contato segue para o CRM como sempre.</p>
        <label className={styles.field}>
          <span className={styles.label}>Texto do botão</span>
          <input className={styles.input} maxLength={40} placeholder={ctaPlaceholder} value={look.ctaLabel ?? ""} onChange={(e) => setLook({ ctaLabel: e.target.value || null })} />
        </label>
      </fieldset>

      <button type="button" className={styles.ghost} onClick={() => setLook({ ...data.defaults.appearance, showResponsible: look.showResponsible })}><RotateCcw size={16} />Restaurar estilo padrão</button>
    </div>
  );

  const sectionEditor = (type: SectionType) => {
    if (type === "hero") return <p className={styles.hint}>Logo, título, capa e botão principal ficam na aba <button type="button" className={styles.link} onClick={() => setTab("aparencia")}>Aparência</button>.</p>;
    if (type === "catalog") return <p className={styles.hint}>Automático: todos os imóveis publicados da imobiliária, com busca, filtros e paginação. Some sozinho enquanto não houver imóvel no ar.</p>;
    if (type === "contact") return <p className={styles.hint}>Mostra só os canais públicos válidos (WhatsApp, telefone, e-mail), o horário e a cidade de <Link href="/configuracoes/imobiliaria">Configurações</Link>. O endereço interno nunca aparece.</p>;
    if (type === "about") return (
      <div className={styles.group}>
        <p className={styles.hint}>A descrição vem de <Link href="/configuracoes/imobiliaria">Configurações</Link>{org.description ? "." : " (ainda vazia)."}</p>
        <label className={styles.field}>
          <span className={styles.label}>Áreas de atuação</span>
          <span className={styles.inline}>
            <input className={styles.input} maxLength={60} value={areaInput} placeholder="Ex.: Centro, Bom Retiro, imóveis comerciais" onChange={(e) => setAreaInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addArea(); } }} />
            <button type="button" className={styles.secondary} onClick={addArea} disabled={config.areas.length >= 12}>Adicionar</button>
          </span>
        </label>
        {config.areas.length > 0 && <ul className={styles.tags}>{config.areas.map((area) => <li key={area}>{area}<button type="button" aria-label={`Remover ${area}`} onClick={() => update({ areas: config.areas.filter((a) => a !== area) })}>×</button></li>)}</ul>}
      </div>
    );
    if (type === "team") return (
      <div className={styles.group}>
        <p className={styles.hint}>Escolha quem aparece. Só nome, foto e função — nunca e-mail ou login. Quem sair da equipe some na hora.</p>
        <ul className={styles.pickList}>
          {data.options.members.map((member) => (
            <li key={member.id}><label className={styles.check}>
              <input type="checkbox" checked={config.teamMemberIds.includes(member.id)} onChange={(e) => update({ teamMemberIds: e.target.checked ? [...config.teamMemberIds, member.id] : config.teamMemberIds.filter((id) => id !== member.id) })} />
              <span>{member.name} <small>{member.role}</small></span>
            </label></li>
          ))}
        </ul>
        {fieldError("teamMemberIds")}
      </div>
    );
    // Destaques
    const byId = new Map(data.options.listings.map((l) => [l.id, l]));
    return (
      <div className={styles.group}>
        <p className={styles.hint}>Até 6 imóveis da imobiliária, na ordem escolhida. Imóvel vendido, alugado ou fora do ar sai da página sozinho.</p>
        {config.featuredListingIds.length > 0 && <ol className={styles.orderList}>
          {config.featuredListingIds.map((id, index) => {
            const item = byId.get(id);
            const name = featuredCards.get(id)?.name ?? item?.name;
            return <li key={id}>
              <span className={styles.orderName}>{name ?? "Imóvel removido"}{(unavailable.has(id) || (item && !item.available)) && <em className={styles.badgeWarn}>indisponível</em>}</span>
              <span className={styles.orderActions}>
                <button type="button" aria-label={`Mover ${name ?? "imóvel"} para cima`} disabled={index === 0} onClick={() => moveFeatured(index, -1)}><ArrowUp size={15} /></button>
                <button type="button" aria-label={`Mover ${name ?? "imóvel"} para baixo`} disabled={index === config.featuredListingIds.length - 1} onClick={() => moveFeatured(index, 1)}><ArrowDown size={15} /></button>
                <button type="button" aria-label={`Tirar ${name ?? "imóvel"} dos destaques`} onClick={() => toggleListing(id)}><Trash2 size={15} /></button>
              </span>
            </li>;
          })}
        </ol>}
        <FeaturedPicker organizationId={org.id} selected={config.featuredListingIds} onToggle={(listing) => {
          if (!config.featuredListingIds.includes(listing.id)) {
            setFeaturedCards((prev) => new Map(prev).set(listing.id, listing));
          }
          toggleListing(listing.id);
        }} />
        {fieldError("featuredListingIds")}
      </div>
    );
  };

  const sectionsTab = (
    <div className={styles.group}>
      <p className={styles.hint}>Ative, oculte e reordene os blocos. Arraste pela alça ou use as setas (teclado e toque). Bloco sem conteúdo fica oculto para o visitante.</p>
      <ol className={styles.sectionList}>
        {config.sections.map((section, index) => {
          const fixed = section.type === "hero";
          const empty = section.visible && !view.sections.includes(section.type);
          return (
            <li key={section.type} className={`${styles.sectionRow} ${dragging === index ? styles.dragging : ""}`}
              draggable={!fixed}
              onDragStart={() => setDragging(index)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => { if (!fixed && dragging !== null) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragging !== null) moveSection(dragging, index); setDragging(null); }}>
              <div className={styles.sectionHead}>
                <span className={styles.handle} aria-hidden="true">{fixed ? "•" : "⠿"}</span>
                <span className={styles.sectionName}>
                  {SECTION_LABELS[section.type]}
                  <small>{fixed ? "Sempre no topo" : !section.visible ? "Oculto" : empty ? "Sem conteúdo — oculto" : "Visível"}</small>
                </span>
                <span className={styles.orderActions}>
                  {!fixed && <>
                    <button type="button" aria-label={`Mover ${SECTION_LABELS[section.type]} para cima`} disabled={index <= 1} onClick={() => moveSection(index, index - 1)}><ArrowUp size={15} /></button>
                    <button type="button" aria-label={`Mover ${SECTION_LABELS[section.type]} para baixo`} disabled={index === config.sections.length - 1} onClick={() => moveSection(index, index + 1)}><ArrowDown size={15} /></button>
                    <button type="button" aria-pressed={!section.visible} aria-label={section.visible ? `Ocultar ${SECTION_LABELS[section.type]}` : `Mostrar ${SECTION_LABELS[section.type]}`}
                      onClick={() => update({ sections: config.sections.map((s, i) => (i === index ? { ...s, visible: !s.visible } : s)) })}>
                      {section.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                  </>}
                  <button type="button" className={styles.editButton} aria-expanded={openSection === section.type} onClick={() => setOpenSection(openSection === section.type ? null : section.type)}>Editar</button>
                </span>
              </div>
              {openSection === section.type && <div className={styles.sectionBody}>{sectionEditor(section.type)}</div>}
            </li>
          );
        })}
      </ol>
    </div>
  );

  const alerts = [...data.preview.warnings.map((w) => w.message), ...(!data.slug && !slug.trim() ? ["Escolha um endereço curto para divulgar (ex.: /i/sua-imobiliaria)."] : []), ...(!data.published ? ["A vitrine personalizada ainda não foi publicada: o público vê a apresentação padrão."] : [])];
  const channels = [
    { label: "WhatsApp", ok: !!data.preview.contact.whatsapp, detail: org.whatsapp },
    { label: "Telefone", ok: !!org.phone, detail: org.phone },
    { label: "E-mail", ok: !!org.email, detail: org.email },
    { label: "Chat pelo anúncio", ok: data.preview.inventory.total > 0, detail: data.preview.inventory.total > 0 ? "em cada imóvel publicado" : "sem imóveis publicados" },
  ];

  const promoteTab = (
    <div className={styles.group}>
      <label className={styles.field}>
        <span className={styles.label}>Endereço público</span>
        <span className={styles.slugRow}>
          <span className={styles.slugPrefix}>{origin.replace(/^https?:\/\//, "")}/i/</span>
          <input className={styles.input} value={slug} readOnly={data.slugLocked} aria-describedby="slug-hint" maxLength={60}
            placeholder={normalizeSlug(org.name)} onChange={(e) => setSlug(e.target.value)} onBlur={() => setSlug((s) => (s.trim() ? normalizeSlug(s) : ""))} />
        </span>
        <span id="slug-hint" className={styles.hint}>
          {data.slugLocked ? "Fixo depois da primeira publicação, para não quebrar links já divulgados. O link antigo também continua funcionando."
            : "Letras sem acento, números e hífens (3 a 40). Não muda sozinho se o nome da empresa mudar e fica fixo depois de publicar."}
        </span>
        {!data.slugLocked && !slug && <button type="button" className={styles.link} onClick={() => setSlug(normalizeSlug(org.name))}>Usar “{normalizeSlug(org.name)}”</button>}
        {fieldError("slug")}
      </label>

      <div className={styles.field}>
        <span className={styles.label}>Link para divulgar</span>
        {publicUrl ? <>
          <code className={styles.url}>{publicUrl}</code>
          <span className={styles.inline}>
            <button type="button" className={styles.secondary} onClick={copyLink}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copiado!" : "Copiar link"}</button>
            <a className={styles.secondary} href={publicPath!} target="_blank" rel="noopener noreferrer"><OpenNewWindow size={16} />Abrir página publicada</a>
          </span>
          {!data.slugLocked && <span className={styles.hint}>O endereço curto passa a valer quando a vitrine for publicada com ele.</span>}
        </> : <span className={styles.hint}>Disponível depois da primeira publicação.</span>}
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Canais disponíveis</span>
        <ul className={styles.channels}>
          {channels.map((c) => <li key={c.label} className={c.ok ? styles.channelOk : styles.channelOff}>{c.ok ? <Check size={15} /> : <PhoneIcon size={15} />}<strong>{c.label}</strong><span>{c.ok ? c.detail : "não configurado"}</span></li>)}
        </ul>
        <span className={styles.hint}>A página mostra só os canais que a imobiliária pode realmente usar. Edite em <Link href="/configuracoes/imobiliaria">Configurações</Link> — vale na hora.</span>
      </div>

      {alerts.length > 0 && <div className={styles.field}>
        <span className={styles.label}>Alertas de configuração</span>
        <ul className={styles.alerts}>{alerts.map((a) => <li key={a}><AlertTriangle size={15} />{a}</li>)}</ul>
      </div>}

      <ShowcaseStatsPanel token={token} />
    </div>
  );

  const preview = (
    <div className={styles.previewPane}>
      <div className={styles.previewBar}>
        <span className={styles.previewTitle}>Prévia</span>
        <div className={styles.segmented} role="group" aria-label="Tamanho da prévia">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={15} />Desktop</button>
          <button type="button" aria-pressed={device === "celular"} onClick={() => setDevice("celular")}><Smartphone size={15} />Celular</button>
        </div>
      </div>
      <div className={styles.previewScroll}>
        {/* inert: a prévia não abre links, conversas nem WhatsApp, e não conta visualização. */}
        <div className={`${styles.previewFrame} ${device === "celular" ? styles.phone : ""}`} inert aria-label="Prévia da página pública">
          <ScaledPreview desktop={device === "desktop"}>
            <ShowcaseView view={view} preview catalog={<PreviewCatalog listings={catalogSample} total={view.inventory.total} />} />
          </ScaledPreview>
        </div>
      </div>
    </div>
  );

  return (
    <div className={styles.editor}>
      <div className={styles.topBar}>
        <div className={styles.titleBlock}>
          <h1>Minha vitrine</h1>
          <span className={`${styles.status} ${statusTone}`} role="status">{status}</span>
          {data.publishedAt && !dirty && <span className={styles.meta}>Publicado em {new Date(data.publishedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>}
        </div>
        <div className={styles.topActions}>
          <button type="button" className={styles.ghost} disabled={!!busy || (!dirty && data.state !== "DRAFT_SAVED" && data.state !== "DRAFT_NEVER_PUBLISHED")} onClick={() => setConfirmDiscard(true)}><RotateCcw size={16} />Descartar alterações</button>
          <button type="button" className={styles.secondary} disabled={!!busy || !dirty} onClick={() => void save()}><Save size={16} />{busy === "save" ? "Salvando…" : "Salvar rascunho"}</button>
          <button type="button" className={styles.primary} disabled={!!busy || (!dirty && data.state === "PUBLISHED")} onClick={() => void publish()}><Send size={16} />{busy === "publish" ? "Publicando…" : "Publicar alterações"}</button>
        </div>
      </div>
      {problem && !problem.field && <div className={styles.alertError} role="alert">
        <span>{problem.message}</span>
        {problem.conflict && <button type="button" className={styles.secondary} disabled={!!busy} onClick={() => void reloadCurrent()}>Recarregar versão atual</button>}
      </div>}
      {problem?.field && <div className={styles.alertError} role="alert"><span>Confira o campo destacado: {problem.message}</span></div>}
      {notice && <p className={styles.alertOk} role="status">{notice}</p>}

      <div className={styles.modeSwitch} role="group" aria-label="Editar ou visualizar">
        <button type="button" aria-pressed={mode === "editar"} onClick={() => setMode("editar")}>Editar</button>
        <button type="button" aria-pressed={mode === "visualizar"} onClick={() => setMode("visualizar")}>Visualizar</button>
      </div>

      <div className={styles.workspace} data-mode={mode}>
        <aside className={styles.controls} aria-label="Configurações da vitrine" inert={!!busy} aria-busy={!!busy}>
          <div className={styles.tabs} role="tablist" aria-label="Áreas do editor">
            {([["aparencia", "Aparência"], ["secoes", "Seções"], ["divulgacao", "Divulgação"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className={styles.panel}>
            {tab === "aparencia" ? appearanceTab : tab === "secoes" ? sectionsTab : promoteTab}
          </div>
        </aside>
        {preview}
      </div>

      <dialog ref={discardDialog} className={styles.dialog} onClose={() => setConfirmDiscard(false)} aria-labelledby="discard-title">
        <h2 id="discard-title">Descartar alterações?</h2>
        <ul className={styles.dialogList}>
          {dirty && <li>As alterações não salvas desta tela serão perdidas.</li>}
          {data.state === "DRAFT_SAVED" && <li>O rascunho salvo{data.draftUpdatedAt ? ` em ${new Date(data.draftUpdatedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""} será substituído pela versão publicada.</li>}
          {data.state === "DRAFT_NEVER_PUBLISHED" && <li>O rascunho salvo volta à apresentação padrão (o endereço escolhido é mantido).</li>}
          <li>A página pública não muda.</li>
        </ul>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.secondary} onClick={() => setConfirmDiscard(false)} autoFocus>Continuar editando</button>
          <button type="button" className={styles.danger} onClick={() => void discard()}>Descartar</button>
        </div>
      </dialog>
    </div>
  );
}

function FeaturedPicker({ organizationId, selected, onToggle }: {
  organizationId: string;
  selected: string[];
  onToggle: (listing: Listing) => void;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: CatalogSearchResult | null } | null>(null);
  const key = `${organizationId}:${page}:${attempt}`;
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ imobiliaria: organizationId, pagina: String(page), porPagina: "24", ordem: "newest" });
    async function load() {
      try {
        const response = await fetch(`${getPublicApiUrl()}/catalog/search?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error();
        const data: CatalogSearchResult = await response.json();
        if (!controller.signal.aborted) setResult({ key, data });
      } catch {
        if (!controller.signal.aborted) setResult({ key, data: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [open, organizationId, page, key]);

  const current = result?.key === key ? result : null;
  const data = current?.data;
  return <details className={styles.picker} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>Escolher imóveis ({selected.length}/6)</summary>
    {open && <>
      {!current && <p role="status">Carregando imóveis…</p>}
      {current && !data && <p role="alert">Falha ao carregar os imóveis. <button type="button" onClick={() => setAttempt(attempt + 1)}>Tentar novamente</button></p>}
      {data && <>
        {!data.listings.length && <p className={styles.hint}>Nenhum imóvel publicado nesta página.</p>}
        <ul className={styles.pickList}>{data.listings.map((listing) => (
          <li key={listing.id}><label className={styles.check}>
            <input type="checkbox" checked={selected.includes(listing.id)} disabled={!selected.includes(listing.id) && selected.length >= 6} onChange={() => onToggle(listing)} />
            <span>{listing.name} <small>{catalogRegion(listing)}</small></span>
          </label></li>
        ))}</ul>
        {(page > 1 || data.totalPages > 1) && <div className={styles.inline}>
          <button type="button" className={styles.secondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</button>
          <span aria-live="polite">Página {page} de {data.totalPages}</span>
          <button type="button" className={styles.secondary} disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Próxima</button>
        </div>}
      </>}
    </>}
  </details>;
}

/** Na prévia, o catálogo é uma amostra estática (a página real busca e pagina no servidor). */
function PreviewCatalog({ listings, total }: { listings: Listing[]; total: number }) {
  return (
    <div className={styles.previewCatalog}>
      <p className={styles.hint}>{total} {total === 1 ? "imóvel publicado" : "imóveis publicados"} · na página, com busca, filtros e paginação.</p>
      <ul>{listings.slice(0, 6).map((l) => <li key={l.id}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {l.images[0]?.url ? <img src={l.images[0].url} alt="" loading="lazy" /> : <span className={styles.noPhoto} />}
        <strong>{l.name}</strong>
      </li>)}</ul>
    </div>
  );
}

function ShowcaseStatsPanel({ token }: { token: string }) {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<ShowcaseStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    authFetch(`${getPublicApiUrl()}/organizations/showcase/stats?dias=${days}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((body: ShowcaseStats) => { if (active) { setStats(body); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [days, token]);
  const series = stats?.showcase.series ?? [];
  const peak = Math.max(1, ...series.map((s) => s.views));
  const value = (n: number | null | undefined) => (n == null ? "Sem dados" : n.toLocaleString("pt-BR"));
  return (
    <section className={styles.stats} aria-labelledby="stats-title">
      <div className={styles.statsHead}>
        <h2 id="stats-title">Indicadores</h2>
        <label className={styles.inline}>Período
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className={styles.select}>
            <option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option>
          </select>
        </label>
      </div>
      {failed && <p className={styles.hint}>Indicadores indisponíveis agora. Isso não afeta a página nem o contato.</p>}
      <p className={styles.subLabel}>Da vitrine</p>
      <div className={styles.statGrid}>
        <div className={styles.stat}><strong>{value(stats?.showcase.views)}</strong><span>visualizações da página</span></div>
        <div className={styles.stat}><strong>{value(stats?.showcase.whatsappClicks)}</strong><span>cliques no WhatsApp</span></div>
      </div>
      {stats?.showcase.measuredSince && <div className={styles.spark} aria-hidden="true">{series.map((s) => <span key={s.day} style={{ height: `${Math.max(4, (s.views / peak) * 100)}%` }} title={`${s.day}: ${s.views}`} />)}</div>}
      <p className={styles.hint}>Visualizações contam aberturas da página (não são visitantes únicos). Clique no WhatsApp só mostra a intenção: não confirma mensagem enviada, conversa ou lead.{stats?.showcase.measuredSince ? ` Medição desde ${new Date(stats.showcase.measuredSince + "T12:00:00").toLocaleDateString("pt-BR")}.` : ""}</p>
      <p className={styles.subLabel}>De toda a imobiliária (não atribuído à vitrine)</p>
      <div className={styles.statGrid}>
        <div className={styles.stat}><strong>{value(stats?.company.interestFormsGenerated)}</strong><span>fichas geradas</span></div>
        <div className={styles.stat}><strong>{value(stats?.company.interestFormsReceived)}</strong><span>fichas preenchidas</span></div>
        <div className={styles.stat}><strong>{value(stats?.company.interestFormsPending)}</strong><span>fichas pendentes agora</span></div>
        <div className={styles.stat}><strong>{value(stats?.company.chatLeads)}</strong><span>novos leads pelo chat</span></div>
      </div>
      <p className={styles.hint}>Sem taxa de conversão: fichas e leads vêm de todos os canais da empresa e não podem ser ligados a um clique da vitrine.</p>
    </section>
  );
}
