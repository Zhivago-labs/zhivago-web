"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Listing } from "@zhivago/shared";
import {
  AlertTriangle, ArrowDown, ArrowUp, Check, Copy, Eye, EyeOff, FileClock, Monitor, Phone as PhoneIcon, Plus,
  RotateCcw, Save, Send, Smartphone, Trash2, X,
} from "@/components/icons";
import { authFetch } from "@/lib/browser-token";
import { getPublicApiUrl } from "@/lib/public-api";
import {
  BLOCK_LABELS, isCoreSection, MAX_COVER_SLIDES, MAX_SECTIONS, normalizeSlug, resolveTheme, SECTION_LABELS,
  type BlockType, type ConfigSection, type ContentBlock, type CoverKind, type ListingLayout, type SectionType, type ShowcaseConfig, type ShowcaseEditorData, type ShowcaseStats,
} from "@/lib/showcase-api";
import { useEditHistory } from "@/lib/useEditHistory";
import { useUnsavedChanges } from "@/lib/useUnsavedChanges";
import { FONTS, themeStyle } from "@/lib/showcase-theme";
import { BLOCK_LIBRARY, BlockEditor, Field, ImageButton, type EditorTools } from "./BlockEditor";
import { ListingPicker, type ListingNames } from "./ListingPicker";
import { PromoteTools } from "./PromoteTools";
import { ScaledPreview } from "./ScaledPreview";
import { ShowcaseListings } from "./ShowcaseListings";
import { ThemePanel } from "./ThemePanel";
import { ShowcaseView } from "./ShowcaseView";
import { YoutubeField } from "./YoutubeField";
import styles from "./ShowcaseEditor.module.css";

type Tab = "aparencia" | "secoes" | "divulgacao";
type Problem = { message: string; field?: string | null; conflict?: boolean };
const MAX_BYTES = 20 * 1024 * 1024;

const TAB_OF_FIELD = (field?: string | null): Tab | null =>
  !field ? null : field === "slug" || field.startsWith("seo") ? "divulgacao" : field.startsWith("appearance") || field.startsWith("theme") ? "aparencia" : "secoes";

const SECTION_HINTS: Record<SectionType, string> = {
  hero: "Capa, logo e título.",
  featured: "Até 6 imóveis escolhidos por você.",
  catalog: "Todos os imóveis, com busca e filtros.",
  about: "Descrição e áreas de atuação.",
  team: "Quem atende na imobiliária.",
  contact: "WhatsApp, telefone, e-mail e horário.",
};
const PREVIEW_DELAY_MS = 350;

const listingNames = (data: ShowcaseEditorData): ListingNames => new Map(data.options.listings.map((l) => [l.id, { name: l.name, available: l.available }]));
const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function ShowcaseEditor({ initial, token, origin }: { initial: ShowcaseEditorData; token: string; origin: string }) {
  const [data, setData] = useState(initial);
  const history = useEditHistory(initial.draft);
  const { value: config, edit, replace } = history;
  const [slug, setSlug] = useState(initial.slug ?? "");
  const [tab, setTab] = useState<Tab>("aparencia");
  const [mode, setMode] = useState<"editar" | "visualizar">("editar");
  const [device, setDevice] = useState<"desktop" | "celular">("desktop");
  const [busy, setBusy] = useState<null | "save" | "publish" | "discard" | "reload" | "restore" | (string & {})>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [notice, setNotice] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [showVersions, setShowVersions] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [areaInput, setAreaInput] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const [catalogSample, setCatalogSample] = useState<Listing[]>([]);
  const [names, setNames] = useState<ListingNames>(() => listingNames(initial));
  // Prévia: a página que o SERVIDOR monta com o que está na tela, pela mesma função da página pública.
  const [preview, setPreview] = useState(initial.preview);
  const [previewProblem, setPreviewProblem] = useState<{ config: ShowcaseConfig; message: string; field: string | null } | null>(null);
  const rendered = useRef(JSON.stringify(initial.draft));
  const previewArea = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLElement>(null);

  const dirty = !sameJson(config, data.draft) || (slug.trim() ? normalizeSlug(slug) : "") !== (data.slug ?? "");
  const status = dirty ? "Alterações não salvas" : data.state === "PUBLISHED" ? "Publicado" : data.state === "NEVER_SAVED" ? "Apresentação padrão (nunca salva)" : data.state === "DRAFT_SAVED" ? "Rascunho salvo — não publicado" : "Rascunho salvo — nunca publicado";
  const statusTone = dirty ? styles.toneWarn : data.state === "PUBLISHED" ? styles.toneOk : styles.toneInfo;
  // As cores respondem na hora; o resto chega com a prévia do servidor.
  const view = useMemo(() => ({ ...preview, theme: resolveTheme(config.theme, data.templates) }), [preview, config.theme, data.templates]);
  const org = data.organization;
  const publicPath = data.slugLocked && data.slug ? `/i/${data.slug}` : data.fallbackPath;
  const look = config.appearance;
  const whatsappOk = !!preview.contact.whatsapp;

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
    const body = JSON.stringify(config);
    if (body === rendered.current) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await authFetch(`${getPublicApiUrl()}/organizations/showcase/preview`, {
          method: "POST", signal: controller.signal, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: `{"config":${body}}`,
        });
        const json = await response.json();
        if (controller.signal.aborted) return;
        if (response.ok) { rendered.current = body; setPreview(json); setPreviewProblem(null); }
        else setPreviewProblem({ config, message: json?.error ?? "Não foi possível atualizar a prévia.", field: json?.field ?? null });
      } catch {
        if (!controller.signal.aborted) setPreviewProblem({ config, message: "Sem conexão: a prévia pode estar desatualizada.", field: null });
      }
    }, PREVIEW_DELAY_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [config, token]);

  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y. Dentro de um campo de texto vale o desfazer do próprio navegador.
  const { undo, redo } = history;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key !== "z" && key !== "y") return;
      const target = event.target as HTMLElement;
      if (target.closest('textarea, dialog, input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"])') || controls.current?.inert) return;
      event.preventDefault();
      if (key === "y" || event.shiftKey) redo(); else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo]);

  // Leva o painel até o bloco aberto (clique na prévia, bloco novo ou campo com erro).
  useEffect(() => {
    if (openId) document.getElementById(`row-${openId}`)?.scrollIntoView({ block: "nearest" });
  }, [openId, tab, mode]);

  const update = (patch: Partial<ShowcaseConfig>) => { edit((c) => ({ ...c, ...patch })); setNotice(""); };
  // A partir do estado mais recente: um envio demorado não desfaz o que foi editado enquanto isso.
  const setLook = (patch: Partial<ShowcaseConfig["appearance"]>) => { edit((c) => ({ ...c, appearance: { ...c.appearance, ...patch } })); setNotice(""); };
  const setTheme = (patch: Partial<ShowcaseConfig["theme"]>) => { edit((c) => ({ ...c, theme: { ...c.theme, ...patch } })); setNotice(""); };

  const setSeo = (patch: Partial<ShowcaseConfig["seo"]>) => { edit((c) => ({ ...c, seo: { ...c.seo, ...patch } })); setNotice(""); };
  const setSections = (change: (sections: ConfigSection[]) => ConfigSection[], step = true) => { edit((c) => ({ ...c, sections: change(c.sections) }), step); setNotice(""); };

  /** `undoable`: o conteúdo da tela foi trocado por outro (descartar, restaurar) e dá para voltar. */
  function adopt(next: ShowcaseEditorData, message: string, undoable = false) {
    setData(next);
    replace(next.draft, undoable);
    rendered.current = JSON.stringify(next.draft);
    setPreview(next.preview);
    setPreviewProblem(null);
    setSlug(next.slug ?? "");
    setNames((current) => new Map([...current, ...listingNames(next)]));
    setProblem(null);
    setNotice(message);
  }

  function openSection(id: string) {
    const section = config.sections.find((item) => item.id === id);
    if (!section) return;
    setMode("editar");
    if (section.type === "hero") return setTab("aparencia");
    setTab("secoes");
    setOpenId(id);
  }

  function showProblem(next: Problem) {
    setProblem(next);
    const target = TAB_OF_FIELD(next.field);
    if (!target) return;
    setTab(target);
    setMode("editar");
    const index = next.field?.match(/^sections\.(\d+)/)?.[1];
    const section = index ? config.sections[Number(index)] : config.sections.find((s) => s.type === (next.field === "teamMemberIds" ? "team" : next.field?.startsWith("featured") ? "featured" : ""));
    if (section) setOpenId(section.id);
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
      showProblem({ message: json?.error || "Não foi possível concluir. Suas alterações continuam na tela.", field: json?.field ?? null, conflict: json?.code === "VERSION_CONFLICT" });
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
      replace(data.draft, true);
      setSlug(data.slug ?? "");
      setProblem(null);
      setNotice("Alterações descartadas.");
      return;
    }
    setBusy("discard");
    const next = await request("/organizations/showcase/discard", "POST", { baseVersion: data.draftVersion });
    setBusy(null);
    if (next) adopt(next, data.published ? "Rascunho descartado: voltou à versão publicada." : "Rascunho descartado: voltou à apresentação padrão.", true);
  }

  async function restore(versionId: string) {
    setShowVersions(false);
    setBusy("restore");
    const next = await request("/organizations/showcase/restore", "POST", { baseVersion: data.draftVersion, versionId });
    setBusy(null);
    if (next) adopt(next, "Versão restaurada como rascunho. Confira a prévia e publique quando quiser; a página pública não mudou.", true);
  }

  async function reloadCurrent() {
    setBusy("reload");
    const fresh = await request("/organizations/showcase", "GET");
    setBusy(null);
    if (fresh) adopt(fresh, "Versão atual carregada.");
  }

  async function sendImage(key: string, file: File | undefined): Promise<string | null> {
    if (!file) return null;
    const fail = (message: string) => { setProblem({ message }); return null; };
    if (!file.type.startsWith("image/")) return fail("Escolha um arquivo de imagem (JPG, PNG ou WebP).");
    if (file.size > MAX_BYTES) return fail("Imagem muito grande. O limite é 20 MB.");
    setBusy(key);
    setProblem(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await authFetch(`${getPublicApiUrl()}/users/me/showcase/image?kind=cover`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
      const json = await response.json().catch(() => null);
      return response.ok && json?.url ? json.url : fail(json?.error || "Não foi possível enviar a imagem.");
    } catch {
      return fail("Erro de conexão ao enviar a imagem.");
    } finally {
      setBusy(null);
    }
  }
  const onSeen = (listing: Listing) => setNames((current) => new Map(current).set(listing.id, { name: listing.name, available: true }));
  const tools: EditorTools = { organizationId: org.id, options: data.options, publicLocation: org.publicLocation, names, onSeen, busy, sendImage };

  const nameOf = (section: ConfigSection) => (!isCoreSection(section.type) && (section as ContentBlock).data.title.trim()) || BLOCK_LABELS[section.type];
  function moveSection(index: number, to: number) {
    if (index < 1 || to < 1 || to >= config.sections.length || index === to) return; // a apresentação fica no topo
    setSections((list) => { const next = [...list]; const [item] = next.splice(index, 1); next.splice(to, 0, item!); return next; });
    setAnnouncement(`${nameOf(config.sections[index]!)} movida para a posição ${to + 1} de ${config.sections.length}.`);
  }
  /** Entra logo depois do bloco aberto, ou no fim da página. */
  function insertSection(section: ConfigSection, after = config.sections.findIndex((item) => item.id === openId)) {
    setSections((list) => (after > 0 ? [...list.slice(0, after + 1), section, ...list.slice(after + 1)] : [...list, section]));
    setOpenId(section.id);
    setAnnouncement(`${BLOCK_LABELS[section.type]} adicionada.`);
  }
  const newId = () => crypto.randomUUID().slice(0, 13);
  function addSection(type: SectionType | BlockType) {
    setAdding(false);
    insertSection((isCoreSection(type) ? { id: newId(), type, visible: true } : { id: newId(), type, visible: true, data: BLOCK_LIBRARY[type].empty() }) as ConfigSection);
  }
  function removeSection(section: ConfigSection) {
    setSections((list) => list.filter((item) => item.id !== section.id));
    setOpenId(null);
    setNotice(`“${nameOf(section)}” removida. Use Desfazer para trazer de volta.`);
  }

  function addArea() {
    const value = areaInput.trim().replace(/[<>]/g, "");
    if (value.length < 2 || config.areas.includes(value) || config.areas.length >= 12) return;
    update({ areas: [...config.areas, value.slice(0, 60)] });
    setAreaInput("");
  }

  /** A prévia é inerte (nada abre nela), então o bloco é achado pela posição do clique. */
  function blockAt(event: React.MouseEvent): string | null {
    for (const element of previewArea.current?.querySelectorAll<HTMLElement>("[data-block-id]") ?? []) {
      const box = element.getBoundingClientRect();
      if (event.clientY >= box.top && event.clientY < box.bottom) return element.dataset.blockId!;
    }
    return null;
  }

  const fieldError = (prefix: string) => problem?.field?.startsWith(prefix) ? <p className={styles.fieldError} role="alert">{problem.message}</p> : null;
  const ctaPlaceholder = look.primaryAction === "whatsapp" ? "Falar no WhatsApp" : "Ver imóveis";

  // ── Controles ────────────────────────────────────────────────────────────────────────────────
  const appearanceTab = (
    <div className={styles.group}>
      <ThemePanel theme={config.theme} templates={data.templates} onChange={setTheme} error={fieldError("theme")} />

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
        <div className={styles.choiceOptions}>
          {([["image", "Imagem"], ["carousel", "Carrossel"], ["video", "Vídeo"]] as [CoverKind, string][]).map(([kind, text]) => (
            <label key={kind}><input type="radio" name="cover-kind" checked={look.coverKind === kind} onChange={() => setLook({ coverKind: kind })} /><span>{text}</span></label>
          ))}
        </div>
        {look.coverKind === "video" && <>
          <YoutubeField value={look.coverYoutubeId} onChange={(coverYoutubeId) => setLook({ coverYoutubeId })}
            hint="O vídeo toca quando o visitante clica. Use um vídeo público ou não listado. A imagem abaixo é a capa dele; sem imagem, usamos a miniatura do YouTube." />
          {fieldError("appearance.coverYoutubeId")}
        </>}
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
          <ImageButton id="cover" label={look.coverUrl ? "Trocar capa" : "Enviar capa"} tools={tools} onSent={(coverUrl) => setLook({ coverUrl })} />
          {look.coverUrl && <button type="button" className={styles.ghost} disabled={!!busy} onClick={() => setLook({ coverUrl: null, coverMobileUrl: null })}><Trash2 size={16} />Remover</button>}
        </div>
        <label className={styles.check}>
          <input type="checkbox" checked={look.coverText} onChange={(e) => setLook({ coverText: e.target.checked })} disabled={!look.coverUrl && !(look.coverKind === "video" && look.coverYoutubeId)} />
          Escrever o título sobre a capa
        </label>
        <p className={styles.hint}>Desmarque se a imagem já traz texto ou logotipo: a capa aparece limpa e o título fica abaixo dela.</p>
        {look.coverUrl && <>
          <p className={styles.subLabel}>Capa para celular (opcional)</p>
          <div className={styles.inline}>
            <ImageButton id="coverMobile" label={look.coverMobileUrl ? "Trocar capa do celular" : "Enviar capa do celular"} tools={tools} onSent={(coverMobileUrl) => setLook({ coverMobileUrl })} />
            {look.coverMobileUrl && <button type="button" className={styles.ghost} onClick={() => setLook({ coverMobileUrl: null })}><Trash2 size={16} />Usar a mesma</button>}
          </div>
        </>}
        {look.coverKind === "carousel" && <>
          <p className={styles.subLabel}>Mais fotos do carrossel ({look.coverSlides.length}/{MAX_COVER_SLIDES})</p>
          {look.coverSlides.length > 0 && <ul className={styles.slides}>{look.coverSlides.map((url, index) => (
            <li key={url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt="" />
              <button type="button" aria-label={`Remover foto ${index + 2} do carrossel`} onClick={() => setLook({ coverSlides: look.coverSlides.filter((item) => item !== url) })}><Trash2 size={14} /></button>
            </li>
          ))}</ul>}
          <ImageButton id="slide" label="Adicionar foto" tools={tools} disabled={look.coverSlides.length >= MAX_COVER_SLIDES} onSent={(url) => setLook({ coverSlides: [...look.coverSlides, url] })} />
          <p className={styles.hint}>A capa acima é a primeira foto. As fotos não passam sozinhas: o visitante avança.</p>
        </>}
        {fieldError("appearance.coverUrl") ?? fieldError("appearance.coverMobileUrl") ?? fieldError("appearance.coverSlides")}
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

      <button type="button" className={styles.ghost} onClick={() => { update({ appearance: { ...data.defaults.appearance, showResponsible: look.showResponsible }, theme: data.defaults.theme }); }}><RotateCcw size={16} />Restaurar estilo padrão</button>
    </div>
  );

  const sectionEditor = (section: ConfigSection) => {
    if (!isCoreSection(section.type)) return (
      <BlockEditor block={section as ContentBlock} tools={tools}
        patch={(patch) => setSections((list) => list.map((item) => (item.id === section.id ? { ...item, data: { ...(item as ContentBlock).data, ...patch } } as ConfigSection : item)), false)} />
    );
    const type = section.type;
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
    return (
      <div className={styles.group}>
        <p className={styles.hint}>Até 6 imóveis da imobiliária, na ordem escolhida. Imóvel vendido, alugado ou fora do ar sai da página sozinho.</p>
        <ListingPicker organizationId={org.id} selected={config.featuredListingIds} max={6} names={names} onSeen={onSeen} onChange={(featuredListingIds) => update({ featuredListingIds })} />
        {fieldError("featuredListingIds")}
      </div>
    );
  };

  const sectionsTab = (
    <div className={styles.group}>
      <p className={styles.hint}>Arraste os blocos ou use as setas. Você também pode clicar em um bloco da prévia para editar.</p>
      <button type="button" className={styles.addButton} disabled={config.sections.length >= MAX_SECTIONS} onClick={() => setAdding(true)}><Plus size={17} />Adicionar seção</button>
      <ol className={styles.sectionList}>
        {config.sections.map((section, index) => {
          const fixed = section.type === "hero";
          const open = openId === section.id;
          const name = nameOf(section);
          const empty = section.visible && !preview.blocks.some((block) => block.id === section.id);
          const status = fixed ? "Sempre no topo" : !section.visible ? "Oculto" : empty ? "Sem conteúdo: não aparece" : "Visível";
          const canDuplicate = !isCoreSection(section.type) && !BLOCK_LIBRARY[section.type as BlockType].once;
          return (
            <li key={section.id} id={`row-${section.id}`} className={`${styles.sectionRow} ${dragging === index ? styles.dragging : ""} ${open ? styles.sectionOpen : ""}`}
              draggable={!fixed && !open}
              onDragStart={() => setDragging(index)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(e) => { if (!fixed && dragging !== null) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (dragging !== null) moveSection(dragging, index); setDragging(null); }}>
              <div className={styles.sectionHead}>
                <span className={styles.handle} aria-hidden="true">{fixed ? "•" : "⠿"}</span>
                <span className={styles.sectionName}>
                  {name}
                  <small>{name === BLOCK_LABELS[section.type] ? status : status === "Visível" ? BLOCK_LABELS[section.type] : `${BLOCK_LABELS[section.type]} · ${status}`}</small>
                </span>
                <span className={styles.orderActions}>
                  {!fixed && <>
                    <button type="button" aria-label={`Mover ${name} para cima`} disabled={index <= 1} onClick={() => moveSection(index, index - 1)}><ArrowUp size={15} /></button>
                    <button type="button" aria-label={`Mover ${name} para baixo`} disabled={index === config.sections.length - 1} onClick={() => moveSection(index, index + 1)}><ArrowDown size={15} /></button>
                    <button type="button" aria-pressed={!section.visible} aria-label={section.visible ? `Ocultar ${name}` : `Mostrar ${name}`}
                      onClick={() => setSections((list) => list.map((item) => (item.id === section.id ? { ...item, visible: !item.visible } : item)))}>
                      {section.visible ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                  </>}
                  <button type="button" className={styles.editButton} aria-expanded={open} aria-label={open ? `Fechar ${name}` : `Editar ${name}`} onClick={() => setOpenId(open ? null : section.id)}>{open ? "Fechar" : "Editar"}</button>
                </span>
              </div>
              {open && <div className={styles.sectionBody}>
                {problem?.field?.startsWith(`sections.${index}.`) || problem?.field === `sections.${index}` ? <p className={styles.fieldError} role="alert">{problem.message}</p>
                  : previewProblem?.config === config && previewProblem.field?.startsWith(`sections.${index}.`) && <p className={styles.fieldError} role="status">{previewProblem.message}</p>}
                {sectionEditor(section)}
                {!fixed && <div className={styles.sectionFoot}>
                  {canDuplicate && <button type="button" className={styles.ghost} disabled={config.sections.length >= MAX_SECTIONS} onClick={() => insertSection({ ...structuredClone(section), id: newId() }, index)}><Copy size={16} />Duplicar</button>}
                  <button type="button" className={styles.ghost} onClick={() => removeSection(section)}><Trash2 size={16} />Remover seção</button>
                </div>}
              </div>}
            </li>
          );
        })}
      </ol>
      {fieldError("sections") && !openId && fieldError("sections")}
    </div>
  );

  const alerts = [...preview.warnings.map((w) => w.message), ...(!data.slug && !slug.trim() ? ["Escolha um endereço curto para divulgar (ex.: /i/sua-imobiliaria)."] : []), ...(!data.published ? ["A vitrine personalizada ainda não foi publicada: o público vê a apresentação padrão."] : [])];
  const channels = [
    { label: "WhatsApp", ok: !!preview.contact.whatsapp, detail: org.whatsapp },
    { label: "Telefone", ok: !!org.phone, detail: org.phone },
    { label: "E-mail", ok: !!org.email, detail: org.email },
    { label: "Chat pelo anúncio", ok: preview.inventory.total > 0, detail: preview.inventory.total > 0 ? "em cada imóvel publicado" : "sem imóveis publicados" },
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

      {publicPath
        ? <PromoteTools token={token} origin={origin} path={publicPath} locked={data.slugLocked} campaigns={data.campaigns} onCampaigns={(campaigns) => setData((current) => ({ ...current, campaigns }))} />
        : <p className={styles.hint}>O link, o QR Code e as campanhas ficam disponíveis depois da primeira publicação.</p>}

      <fieldset className={styles.field}>
        <legend>Google e compartilhamento</legend>
        <p className={styles.hint}>Como a página aparece na busca e quando alguém envia o link. Vazio, usamos o título, o subtítulo e a capa. Vale depois de publicar.</p>
        <Field label="Título na busca"><input className={styles.input} maxLength={70} placeholder={view.appearance.title} value={config.seo.title ?? ""} onChange={(e) => setSeo({ title: e.target.value || null })} /></Field>
        <Field label="Descrição"><textarea className={styles.textarea} rows={3} maxLength={170} placeholder={view.appearance.subtitle ?? "Ex.: Casas e apartamentos em Ipatinga e região."} value={config.seo.description ?? ""} onChange={(e) => setSeo({ description: e.target.value || null })} /></Field>
        <span className={styles.label}>Imagem do link</span>
        <span className={styles.inline}>
          <ImageButton id="seo" label={config.seo.imageUrl ? "Trocar imagem" : "Enviar imagem"} tools={tools} onSent={(imageUrl) => setSeo({ imageUrl })} />
          {config.seo.imageUrl && <button type="button" className={styles.ghost} onClick={() => setSeo({ imageUrl: null })}><Trash2 size={16} />Usar a capa</button>}
        </span>
        <div className={styles.shareCard} aria-label="Exemplo do link compartilhado">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {(config.seo.imageUrl || look.coverUrl || org.logo) && <img src={(config.seo.imageUrl || look.coverUrl || org.logo)!} alt="" />}
          <span><strong>{config.seo.title || view.appearance.title}</strong><small>{config.seo.description || view.appearance.subtitle || org.description?.slice(0, 157) || `Imóveis de ${org.name} no Zhivago.`}</small></span>
        </div>
        {fieldError("seo")}
      </fieldset>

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

  const previewPane = (
    <div className={styles.previewPane}>
      <div className={styles.previewBar}>
        <span className={styles.previewTitle}>Prévia <small>{previewProblem?.config === config ? previewProblem.message : "clique em um bloco para editar"}</small></span>
        <div className={styles.segmented} role="group" aria-label="Tamanho da prévia">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}><Monitor size={15} />Desktop</button>
          <button type="button" aria-pressed={device === "celular"} onClick={() => setDevice("celular")}><Smartphone size={15} />Celular</button>
        </div>
      </div>
      <div className={styles.previewScroll}>
        {/* Clicar escolhe o bloco; no teclado, o mesmo está na aba Seções. */}
        <div ref={previewArea} className={styles.previewHit}
          onMouseMove={(e) => { const id = blockAt(e); for (const el of e.currentTarget.querySelectorAll<HTMLElement>("[data-block-id]")) el.toggleAttribute("data-hover", el.dataset.blockId === id); }}
          onMouseLeave={(e) => e.currentTarget.querySelectorAll("[data-hover]").forEach((el) => el.removeAttribute("data-hover"))}
          onClick={(e) => { const id = blockAt(e); if (id) openSection(id); }}>
        {/* inert: a prévia não abre links, conversas nem WhatsApp, e não conta visualização. */}
        <div className={`${styles.previewFrame} ${device === "celular" ? styles.phone : ""} ${FONTS[view.theme.font].className}`} style={themeStyle(view.theme)} inert aria-label="Prévia da página pública">
          <ScaledPreview desktop={device === "desktop"}>
            <ShowcaseView view={view} preview selectedId={tab === "secoes" ? openId : null} catalog={<PreviewCatalog listings={catalogSample} total={view.inventory.total} layout={view.theme.catalogLayout} />} />
          </ScaledPreview>
        </div>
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
          <button type="button" className={styles.ghost} disabled={!!busy || !history.canUndo} onClick={undo} title="Desfazer (Ctrl+Z)"><RotateCcw size={16} />Desfazer</button>
          <button type="button" className={styles.ghost} disabled={!!busy || !history.canRedo} onClick={redo} title="Refazer (Ctrl+Y)"><RotateCcw size={16} className={styles.flip} />Refazer</button>
          <button type="button" className={styles.ghost} disabled={!!busy || !data.versions.length} onClick={() => setShowVersions(true)}><FileClock size={16} />Histórico</button>
          <button type="button" className={styles.ghost} disabled={!!busy || (!dirty && data.state !== "DRAFT_SAVED" && data.state !== "DRAFT_NEVER_PUBLISHED")} onClick={() => setConfirmDiscard(true)}><Trash2 size={16} />Descartar alterações</button>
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

      <p className={styles.srOnly} aria-live="polite">{announcement}</p>

      <div className={styles.modeSwitch} role="group" aria-label="Editar ou visualizar">
        <button type="button" aria-pressed={mode === "editar"} onClick={() => setMode("editar")}>Editar</button>
        <button type="button" aria-pressed={mode === "visualizar"} onClick={() => { setMode("visualizar"); if (window.innerWidth < 600) setDevice("celular"); }}>Visualizar</button>
      </div>

      <div className={styles.workspace} data-mode={mode}>
        <aside ref={controls} className={styles.controls} aria-label="Configurações da vitrine" inert={!!busy} aria-busy={!!busy}>
          <div className={styles.tabs} role="tablist" aria-label="Áreas do editor">
            {([["aparencia", "Aparência"], ["secoes", "Seções"], ["divulgacao", "Divulgação"]] as const).map(([id, label]) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls={`panel-${id}`} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className={styles.panel}>
            {tab === "aparencia" ? appearanceTab : tab === "secoes" ? sectionsTab : promoteTab}
          </div>
        </aside>
        {previewPane}
      </div>

      <Dialog open={confirmDiscard} onClose={() => setConfirmDiscard(false)} labelledBy="discard-title">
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
      </Dialog>

      <Dialog open={adding} onClose={() => setAdding(false)} labelledBy="add-title" wide>
        <div className={styles.dialogTitle}><h2 id="add-title">Adicionar seção</h2><button type="button" className={styles.ghost} aria-label="Fechar" onClick={() => setAdding(false)}><X size={18} /></button></div>
        <ul className={styles.library}>
          {([...Object.keys(BLOCK_LIBRARY), ...Object.keys(SECTION_LABELS)] as (BlockType | SectionType)[]).map((type) => {
            const core = isCoreSection(type);
            const used = config.sections.some((section) => section.type === type) && (core || BLOCK_LIBRARY[type as BlockType].once);
            if (core && used) return null; // os de sempre só voltam aqui se foram removidos
            return <li key={type}><button type="button" disabled={used} onClick={() => addSection(type)}>
              <strong>{BLOCK_LABELS[type]}</strong><small>{used ? "Já está na página." : core ? SECTION_HINTS[type] : BLOCK_LIBRARY[type as BlockType].hint}</small>
            </button></li>;
          })}
        </ul>
      </Dialog>

      <Dialog open={showVersions} onClose={() => setShowVersions(false)} labelledBy="versions-title">
        <h2 id="versions-title">Versões publicadas</h2>
        <p className={styles.hint}>Restaurar traz a versão de volta como rascunho, no lugar do que está na tela. A página pública só muda quando você publicar.</p>
        <ul className={styles.versions}>{data.versions.map((version) => (
          <li key={version.id}>
            <span><strong>{new Date(version.publishedAt).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</strong><small>{[version.author, version.current && data.published && "no ar agora"].filter(Boolean).join(" · ")}</small></span>
            <button type="button" className={styles.secondary} disabled={!!busy} onClick={() => void restore(version.id)}>Restaurar</button>
          </li>
        ))}</ul>
        <div className={styles.dialogActions}><button type="button" className={styles.secondary} onClick={() => setShowVersions(false)} autoFocus>Fechar</button></div>
      </Dialog>
    </div>
  );
}

function Dialog({ open, onClose, labelledBy, wide, children }: { open: boolean; onClose: () => void; labelledBy: string; wide?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open && dialog?.open) dialog.close();
  }, [open]);
  return <dialog ref={ref} className={`${styles.dialog} ${wide ? styles.dialogWide : ""}`} onClose={onClose} aria-labelledby={labelledBy}>{children}</dialog>;
}

/** Na prévia, o catálogo é uma amostra estática (a página real busca e pagina no servidor). */
function PreviewCatalog({ listings, total, layout }: { listings: Listing[]; total: number; layout: ListingLayout }) {
  return (
    <div className={styles.previewCatalog}>
      <p className={styles.hint}>{total} {total === 1 ? "imóvel publicado" : "imóveis publicados"} · na página, com busca, filtros e paginação.</p>
      <ShowcaseListings listings={listings.slice(0, 6)} layout={layout} label="Imóveis" />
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
        <div className={styles.stat}><strong>{value(stats?.showcase.forms)}</strong><span>formulários recebidos</span></div>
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
