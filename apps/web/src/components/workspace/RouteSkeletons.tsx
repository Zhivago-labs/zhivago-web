"use client";
import type { CSSProperties, ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "@/components/icons";
import crm from "./Workspace.module.css";
import contacts from "@/components/contacts/Contacts.module.css";
import inbox from "@/components/whatsapp/WhatsAppInbox.module.css";
import showcase from "@/components/showcase/ShowcaseEditor.module.css";
import wizard from "@/components/listings/NewListingForm.module.css";
import booking from "@/components/dashboard/ReceivedBookingItem.module.css";
import funnel from "@/app/(workspace)/imobiliaria/page.module.css";
import lead from "@/app/(workspace)/imobiliaria/leads/[id]/page.module.css";
import settings from "@/app/(workspace)/configuracoes/page.module.css";
import listingPage from "@/app/(workspace)/anuncios/novo/page.module.css";
import importPage from "@/app/(workspace)/anuncios/listing-form.module.css";
import { RouteLoading } from "./navigation-status";
import { useWorkspaceRole } from "./role-context";
import s from "./RouteSkeletons.module.css";

/**
 * Um esqueleto por rota do CRM, montado com as MESMAS classes da página (largura, respiro, molduras):
 * quando os dados chegam, nada muda de lugar. Nunca mostra número, contador ou texto de "vazio".
 */

const times = (n: number) => Array.from({ length: n }, (_, i) => i);

function Bone({ w = 120, h = 12, r, className = "", style }: { w?: number | string; h?: number; r?: number | string; className?: string; style?: CSSProperties }) {
  return <span className={`${s.bone} ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

function Page({ label, className, children, as: Tag = "main" }: { label: string; className: string; children: ReactNode; as?: "main" | "div" }) {
  return <Tag className={className} aria-busy="true" data-skeleton="">
    <span className={s.srOnly}>Carregando {label}</span>
    <RouteLoading label={label} />
    {children}
  </Tag>;
}

/** Conteúdo que só aparece se a espera passar de 320 ms. */
function Late({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return <div className={`${s.late} ${className}`} style={style} aria-hidden="true">{children}</div>;
}

/** Texto do mesmo tamanho do real, pintado como bloco: quebra de linha igual em qualquer largura. */
const Ghost = ({ children }: { children: string }) => <span className={s.ghost}><span>{children}</span></span>;
const FILL: CSSProperties = { background: "#e3e7ed" };

function Row({ height = 58, avatar = 36, radius = "50%", end = 72 }: { height?: number; avatar?: number; radius?: number | string; end?: number }) {
  return <div className={s.line} style={{ height }}>
    {avatar > 0 && <Bone w={avatar} h={avatar} r={radius} />}
    <span className={s.fill}><Bone w="46%" h={12} /><br /><Bone w="68%" h={10} /></span>
    <Bone w={end} h={24} r={8} className={s.push} />
  </div>;
}

function Panel({ rows = 3, hint = false, foot = false }: { rows?: number; hint?: boolean; foot?: boolean }) {
  return <section className={crm.panel}>
    <div className={crm.panelHead}><div><Bone w={34} h={34} r={10} /><div><h2><Bone w={170} h={14} /></h2>{hint && <p><Bone w={260} h={10} /></p>}</div></div></div>
    {times(rows).map((i) => <Row key={i} />)}
    {foot && <div className={crm.panelFoot}><Bone w={150} h={11} /></div>}
  </section>;
}

const Tabs = ({ widths }: { widths: number[] }) => <div className={crm.tabs}>{widths.map((w, i) => <span key={i} style={{ padding: "8px 14px", fontSize: 13 }}><Bone w={w} h={11} /></span>)}</div>;

export function OverviewSkeleton() {
  const { orgWide } = useWorkspaceRole();
  return <Page label="Visão geral" className={crm.page}>
    <div className={crm.header}>
      <div><h1>Visão geral</h1><p className={crm.muted}><Bone className={s.late} w={320} h={11} /></p></div>
      <Late className={crm.filters} style={{ margin: 0 }}><Bone w={196} h={40} r={9} /><Bone w={78} h={40} r={9} /></Late>
    </div>
    <Late>
      {/* Faixa "N itens precisam de você": quase sempre presente em operação ativa. */}
      <Bone w="100%" h={46} r={12} style={{ marginBottom: 20 }} />
      {orgWide && <Tabs widths={[95, 90]} />}
      <div className={crm.sections}>{times(4).map((i) => <Panel key={i} rows={2} foot />)}</div>
      <div className={crm.metrics}>{times(4).map((i) => <div className={crm.metric} key={i}><Bone w={40} h={40} r={11} /><div><strong><Bone w={44} h={22} /></strong><span><Bone w={120} h={10} /></span></div></div>)}</div>
    </Late>
  </Page>;
}

export function PendingSkeleton() {
  const { manages } = useWorkspaceRole();
  return <Page label="Pendências" className={crm.page}>
    <div className={crm.header}><div><h1>Pendências</h1><p className={crm.muted}><Bone className={s.late} w={230} h={11} /></p></div></div>
    <Late>{manages && <Tabs widths={[50, 92]} />}{times(3).map((i) => <Panel key={i} rows={2} hint />)}</Late>
  </Page>;
}

export function InboxSkeleton() {
  return <Page label="Conversas" className={inbox.app} as="div">
    <aside className={inbox.sidebar}>
      <header className={inbox.sideHead}><h1>Conversas</h1></header>
      <div className={inbox.searchBar}><div className={inbox.search} /></div>
      <Late className={inbox.filters}>{[52, 88, 106, 82].map((w) => <Bone key={w} w={w} h={32} r={99} />)}</Late>
      <Late className={inbox.list}>{times(6).map((i) => <div key={i} className={inbox.skeletonRow}><i /><div><b /><b /></div></div>)}</Late>
    </aside>
    <section className={inbox.chat} />
  </Page>;
}

export function ContactsSkeleton() {
  const { orgWide, assistant } = useWorkspaceRole();
  return <Page label="Contatos" className={contacts.page}>
    <header className={contacts.header}>
      <div className={contacts.headerText}><span className={contacts.eyebrow}>CRM</span><h1>Contatos</h1><p>Quem procurou a imobiliária, o que cada pessoa quer e quem está atendendo.</p></div>
      {!assistant && <Late className={contacts.headerActions}><Bone w={177} h={40} r={10} /></Late>}
    </header>
    <Late>
      <div className={contacts.tableSwitch}>{[96, 132, 150, 100].map((w) => <span key={w} style={{ padding: "8px 14px", fontSize: 14 }}><Bone w={w} h={12} /></span>)}</div>
      <section className={contacts.surface}>
        <div className={contacts.views}>{[104, 160, 180].map((w) => <span key={w} style={{ padding: "11px 12px 10px", fontSize: 13, borderBottom: "2px solid transparent" }}><Bone w={w} h={11} /></span>)}</div>
        <div className={contacts.toolbar}><Bone h={34} r={8} style={{ flex: "1 1 220px", maxWidth: 340 }} />{times(orgWide ? 3 : 2).map((i) => <Bone key={i} w={124} h={34} r={8} />)}</div>
        <TableRows rows={9} height={46} avatar={26} />
      </section>
    </Late>
  </Page>;
}

function TableRows({ rows, height, avatar = 0, radius = "50%", avatarW }: { rows: number; height: number; avatar?: number; avatarW?: number; radius?: number | string }) {
  return <>
    <div className={s.line} style={{ height: 38, padding: "0 12px", background: "var(--surface-subtle)" }}>{times(5).map((i) => <span key={i} className={`${s.fill} ${i > 1 ? s.wide : ""}`}><Bone w="45%" h={9} /></span>)}</div>
    {times(rows).map((r) => <div key={r} className={s.line} style={{ height, padding: "0 12px" }}>
      {avatar > 0 && <Bone w={avatarW ?? avatar} h={avatar} r={radius} />}
      {times(5).map((i) => <span key={i} className={`${s.fill} ${i > 1 ? s.wide : ""}`}><Bone w={`${78 - ((r + i) % 3) * 14}%`} h={11} /></span>)}
    </div>)}
  </>;
}

export function InterestFormsSkeleton() {
  return <Page label="Fichas de interesse" className={contacts.page}>
    <header className={contacts.header}>
      <div className={contacts.headerText}><span className={contacts.eyebrow}>Atendimento</span><h1>Fichas de interesse</h1><p>Gere um link do imóvel para o cliente preencher. A resposta entra em Contatos › Fora do site.</p></div>
      <Late className={contacts.headerActions}><Bone w={128} h={40} r={10} /></Late>
    </header>
    <Late><section className={contacts.surface}>
      <div className={contacts.views}>{[56, 150, 84].map((w) => <span key={w} style={{ padding: "11px 12px 10px", fontSize: 13, borderBottom: "2px solid transparent" }}><Bone w={w} h={11} /></span>)}</div>
      <TableRows rows={5} height={54} />
    </section></Late>
  </Page>;
}

const FunnelTiles = ({ labels }: { labels: string[] }) => <div className={funnel.statsGrid}>{labels.map((label) => <div key={label} className={funnel.statTile}><span className={funnel.statIcon} style={FILL} /><div><p className={funnel.statValue}><Bone w={40} h={22} /></p><p className={funnel.statLabel}><Ghost>{label}</Ghost></p></div></div>)}</div>;

export function FunnelSkeleton() {
  const { orgWide } = useWorkspaceRole();
  const metrics = useSearchParams().get("view") === "metricas" && orgWide;
  return <Page label="Funil de oportunidades" className={funnel.main}>
    <div className={funnel.pageHeader}>
      <div><h1 className={funnel.title}>Funil de oportunidades</h1><p className={funnel.subtitle}>{metrics ? "Funil, SLA de resposta e desempenho por corretor." : orgWide ? "Todos os leads da organização, agrupados por etapa do funil." : "Seus leads atualmente atribuídos, agrupados por etapa do funil."}</p></div>
      {orgWide && <Late className={funnel.viewTabs}>{[31, 54].map((w) => <span key={w} style={{ padding: "8px 16px", fontSize: 13 }}><Bone w={w} h={11} /></span>)}</Late>}
    </div>
    {metrics ? <Late>
      <section className={funnel.sectionCard}><h2 className={funnel.sectionTitle}><Bone w={120} h={14} /></h2><p><Bone w={280} h={11} /></p><FunnelTiles labels={["Em aberto", "Sem responsável (fila)", "Aguardando 1ª resposta", "Sem resposta há mais de 4 h"]} /></section>
      <div className={funnel.filterBar}><Bone w="60%" h={40} r={9} /></div>
      <section className={funnel.sectionCard}>{times(5).map((i) => <Row key={i} avatar={0} />)}</section>
    </Late> : <Late>
      <FunnelTiles labels={["Oportunidades no resultado", "Em andamento", "SLA vencido", "Sem responsável"]} />
      <div className={funnel.filterBar}>{times(orgWide ? 6 : 4).map((i) => <Bone key={i} h={40} r={9} style={{ flex: "1 1 170px" }} />)}<Bone w={82} h={40} r={9} /></div>
      <div className={`${funnel.viewTabs} ${funnel.shortcuts}`}>{[110, 76, 160].map((w) => <span key={w} style={{ padding: "8px 16px", fontSize: 13 }}><Bone w={w} h={11} /></span>)}</div>
      <div className={funnel.resultBar}><p><Bone w={130} h={10} /></p></div>
      <div className={funnel.board} style={{ overflow: "hidden" }}>{times(6).map((c) => <div key={c} className={funnel.column}>
        <div className={funnel.columnHeader}><span className={funnel.columnTitle}><Bone w={90} h={11} /></span><span className={funnel.columnCount}><Bone w={8} h={8} /></span></div>
        <div className={funnel.columnBody}>{times(c < 3 ? 2 : 1).map((i) => <div key={i} className={funnel.card}><Bone w="70%" h={14} /><Bone w="55%" h={10} /><Bone w="45%" h={10} /><Bone w="100%" h={36} r={9} /><Bone w="35%" h={10} /></div>)}</div>
      </div>)}</div>
    </Late>}
  </Page>;
}

export function PropertiesSkeleton() {
  const { orgWide, canCreate } = useWorkspaceRole();
  return <Page label="Imóveis" className={crm.page}>
    <div className={crm.header}>
      <div><h1>Imóveis</h1><p className={crm.muted}>{orgWide ? "Portfólio da imobiliária" : "Anúncios sob sua responsabilidade"}.</p></div>
      {canCreate && <Late className={crm.actions}><Bone w={162} h={40} r={9} /><Bone w={145} h={40} r={9} /></Late>}
    </div>
    <Late>
      <Tabs widths={[125, 78]} />
      <div className={crm.inventoryHelp}><span style={{ display: "block", padding: "6px 0" }}><Bone w={260} h={10} /></span></div>
      <div className={`${crm.filters} ${crm.toolbar}`}><Bone h={40} r={9} style={{ flex: "1 1 240px", maxWidth: 420 }} />{times(orgWide ? 3 : 2).map((i) => <Bone key={i} w={150} h={40} r={9} />)}</div>
      <p className={crm.resultCount}><Bone w={140} h={10} /></p>
      <div className={crm.tableWrap}><TableRows rows={7} height={95} avatar={48} avatarW={64} radius={8} /></div>
    </Late>
  </Page>;
}

export function BookingsSkeleton() {
  return <Page label="Reservas e temporada" className={crm.page}>
    <div className={crm.header}><div><h1>Reservas / Temporada</h1><p className={crm.muted}>Reservas dos imóveis de temporada da imobiliária, conforme seu acesso. Os valores são os acordados na reserva; não representam receita recebida.</p></div></div>
    <Late>
      <div className={`${crm.filters} ${crm.toolbar}`}><Bone h={40} r={9} style={{ flex: "1 1 240px", maxWidth: 420 }} /><Bone w={76} h={40} r={9} /></div>
      <p className={crm.resultCount}><Bone w={140} h={10} /></p>
      {times(3).map((i) => <div key={i} className={booking.item} style={{ height: 288 }}>
        <div className={booking.header}><Bone w={44} h={44} r="50%" /><span className={s.fill}><Bone w={140} h={12} /><br /><Bone w={170} h={10} /></span><Bone w={92} h={28} r={8} /></div>
        <div className={s.stack} style={{ marginTop: 16 }}><Bone w={350} h={28} r={8} /><Bone w={62} h={28} r={8} /><Bone w={250} h={34} r={8} /></div>
      </div>)}
    </Late>
  </Page>;
}

export function ShowcaseSkeleton() {
  return <Page label="Minha vitrine" className={showcase.editor} as="div">
    <div className={showcase.topBar}><div className={showcase.titleBlock}><h1>Minha vitrine</h1><Bone className={s.late} w={230} h={28} r={99} /></div>
      <Late className={showcase.topActions}><Bone w={186} h={40} r={99} /><Bone w={160} h={40} r={99} /><Bone w={189} h={40} r={99} /></Late></div>
    <Late className={showcase.modeSwitch}><Bone h={40} r={10} style={{ flex: 1 }} /></Late>
    <Late className={showcase.workspace}>
      <div className={showcase.controls}><div className={showcase.tabs}>{times(3).map((i) => <Bone key={i} h={38} r={10} style={{ flex: 1 }} />)}</div>
        <div className={`${showcase.panel} ${s.stack}`}>{times(5).map((i) => <div key={i} className={s.stack}><Bone w={90} h={12} /><Bone w="100%" h={44} r={10} /></div>)}</div></div>
      <div className={showcase.previewPane}><div className={showcase.previewBar}><span className={showcase.previewTitle}><Bone w={52} h={11} /></span><Bone w={190} h={36} r={9} /></div><div style={{ padding: 16 }}><Bone w="100%" h={380} r={12} /></div></div>
    </Late>
  </Page>;
}

export function TeamSkeleton() {
  const { admin, company } = useWorkspaceRole();
  return <Page label="Equipe" className={crm.page}>
    <div className={crm.header}><div><h1>Equipe</h1><p className={crm.muted}>Membros da {company}, quem atende cada imóvel e como os novos clientes são distribuídos.</p></div><Late style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><Bone w={186} h={33} r={99} /><Bone w={176} h={33} r={99} /></Late></div>
    <Late>
      <div className={crm.metrics}>{times(admin ? 4 : 3).map((i) => <div className={crm.metric} key={i}><Bone w={40} h={40} r={11} /><div><strong><Bone w={30} h={22} /></strong><span><Bone w={120} h={10} /></span></div></div>)}</div>
      <Panel rows={2} hint /><Panel rows={4} hint />
    </Late>
  </Page>;
}

function SettingsSkeleton({ title, back, intro, aside }: { title: string; back: string; intro: ReactNode; aside?: ReactNode }) {
  return <Page label={title} className={settings.main}><div className={settings.container}>
    <div className={settings.header}><span className={settings.backLink}><ArrowLeft width={18} height={18} aria-hidden="true" /> {back}</span><div className={settings.titleRow}><h1 className={settings.title}><Bone className={s.late} w={28} h={28} r={8} />{title}</h1>{aside}</div>{intro}</div>
    <Late className={settings.grid}>{times(2).map((i) => <section key={i} className={settings.card}>
      <div className={settings.cardHeader}><Bone w={52} h={52} r={10} /><div><h2 className={settings.cardTitle}><Bone w={190} h={14} /></h2><Bone w={300} h={10} /></div></div>
      {times(3).map((f) => <div key={f} className={s.stack} style={{ gap: 8 }}><Bone w={120} h={11} /><Bone w="100%" h={44} r={10} /></div>)}
    </section>)}</Late>
  </div></Page>;
}
export const AccountSkeleton = () => <SettingsSkeleton title="Configurações da Conta" back="Voltar ao Dashboard" intro={<p className={settings.subtitle}>Gerencie suas informações pessoais, credenciais de acesso, preferências de notificações e conta.</p>} />;
export function CompanySettingsSkeleton() {
  const { admin } = useWorkspaceRole();
  return <SettingsSkeleton title="Configurações da imobiliária" back="Voltar às configurações" aside={admin && <span className={settings.backLink}>Ver vitrine pública <Bone className={s.late} w={15} h={15} /></span>} intro={<>
    <p className={settings.subtitle}>Capa, logo, apresentação e contato que os clientes veem na vitrine da imobiliária. Seus dados pessoais continuam nas configurações da conta.</p>
    {admin && <p className={settings.subtitle}>Estes dados aparecem na página pública assim que você salva, sem esperar publicação. Aparência, blocos, destaques e endereço curto ficam em Minha vitrine (lá a capa da página personalizada pode ser outra).</p>}
  </>} />;
}

export function ListingFormSkeleton({ edit = false }: { edit?: boolean }) {
  return <Page label="formulário do anúncio" className={listingPage.main}>
    <header className={listingPage.header}><span className={listingPage.backLink}>{edit ? <Bone className={s.late} w={150} h={11} /> : <><ArrowLeft size={16} aria-hidden="true" /><span>Voltar ao dashboard</span></>}</span>
      <div><h1 className={listingPage.title}>{edit ? "Editar anúncio" : "Anuncie seu imóvel no Zhivago"}</h1><p className={listingPage.subtitle}>{edit ? <Bone className={s.late} w={240} h={12} /> : "Preencha em poucas etapas. Você pode salvar um rascunho e continuar depois."}</p></div></header>
    <Late className={wizard.form}>
      <div className={`${wizard.rail} ${s.wide}`}>{times(7).map((i) => <Bone key={i} w="100%" h={36} r={10} />)}</div>
      <div className={s.stack}><Bone w={90} h={11} /><Bone w={210} h={24} /><Bone w={360} h={12} /><Bone w="100%" h={44} r={12} /><Bone w="100%" h={250} r={16} /></div>
    </Late>
  </Page>;
}

export function ImportSkeleton() {
  return <Page label="importação de anúncios" className={importPage.main}>
    <span className={importPage.backLink}><ArrowLeft size={15} aria-hidden="true" />Voltar ao dashboard</span>
    <h1 className={importPage.title}>Importar anúncios em lote</h1>
    <Late style={{ maxWidth: 850, margin: "0 auto" }}><Bone w="100%" h={236} r={16} /></Late>
  </Page>;
}

export function LeadSkeleton() {
  return <Page label="oportunidade" className={lead.main}>
    <span className={lead.backLink}>← Voltar</span>
    <Late>
      <div className={lead.hero}><span className={lead.heroAvatar} style={{ ...FILL, borderColor: "transparent" }} /><div className={lead.heroText}><span className={lead.eyebrow}><Bone w={220} h={10} /></span><p className={lead.title}><Bone w={240} h={22} /></p><p className={lead.subtitle}><span><Bone w={250} h={11} /></span><span><Bone w={84} h={11} /></span></p></div>
        <div className={lead.headerActions}><Bone w={140} h={36} r={9} /></div><div className={lead.actionsRow}><Bone w={128} h={36} r={10} /><Bone w={96} h={36} r={10} /></div></div>
      <div className={lead.layout}>
        <div className={lead.mainCol}>{times(2).map((i) => <section key={i} className={lead.section}><h2 className={lead.sectionTitle}><Bone w={150} h={13} /></h2><div className={s.stack}><Bone w="100%" h={36} r={9} /><Bone w="100%" h={64} r={9} /><Bone w={96} h={34} r={9} /></div></section>)}</div>
        <div className={lead.sideCol}><section className={lead.section}><h2 className={lead.sectionTitle}><Bone w={80} h={13} /></h2>{times(6).map((i) => <div key={i} className={s.line} style={{ height: 38 }}><Bone w={80} h={10} /><Bone w={110} h={10} /></div>)}</section></div>
      </div>
    </Late>
  </Page>;
}

export function ContactSkeleton() {
  return <Page label="ficha do contato" className={crm.page}>
    <span className={crm.linkAction}><ArrowLeft width={16} height={16} aria-hidden="true" />Voltar aos contatos</span>
    <Late>
      <div className={crm.header}><div className={crm.property}><Bone w={36} h={36} r="50%" /><div><p style={{ fontSize: 26, marginBottom: 4 }}><Bone w={220} h={22} /></p><p className={crm.muted}><Bone w={230} h={11} /></p></div></div><div><Bone w={220} h={11} /><br /><Bone w={120} h={11} /></div></div>
      <section className={crm.panel}><div className={crm.panelHead}><h2><Bone w={130} h={14} /></h2></div><div className={crm.tableWrap}><TableRows rows={2} height={64} /></div></section>
    </Late>
  </Page>;
}
