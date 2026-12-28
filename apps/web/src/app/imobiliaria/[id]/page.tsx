import Link from "next/link";
import { notFound } from "next/navigation";
import Image from "next/image";
import type { Metadata } from "next";
import { MapPin, MessageCircle, Pencil } from "@/components/icons";
import { getAgencyProfile } from "@/lib/api";
import { photoPreview } from "@/lib/images";
import { getSessionUser } from "@/lib/session";
import { canEditShowcase } from "@/lib/showcase";
import { ShowcaseTabs } from "./ShowcaseTabs";
import { ShareButton } from "./ShareButton";
import styles from "./page.module.css";
import { getShowcaseByUser } from "@/lib/showcase-api";
import { ShowcasePublicPage, showcaseMetadata } from "@/components/showcase/ShowcasePublicPage";

type Params = { params: Promise<{ id: string }> };
type SearchParams = { searchParams: Promise<Record<string, string | string[] | undefined>> };
export async function generateMetadata({ params, searchParams }: Params & SearchParams): Promise<Metadata> {
  const { id } = await params;
  const personal = (await searchParams).perfil === "pessoal";
  // Integrante de imobiliária: a vitrine da imobiliária (canônica no endereço curto, se publicado).
  const view = personal ? null : await getShowcaseByUser(id);
  if (view) return showcaseMetadata(view, `/imobiliaria/${id}`);
  const profile = await getAgencyProfile(id, personal);
  return { title: profile ? profile.organization?.name || (profile.user.accountType === "AGENCY" ? profile.user.companyName || profile.user.name : profile.user.name) : "Perfil não encontrado" };
}
export default async function AgencyPage({ params, searchParams }: Params & SearchParams) {
  const { id } = await params;
  // Anúncio próprio de quem também está numa equipe: o perfil é o da pessoa, não o da imobiliária.
  const personal = (await searchParams).perfil === "pessoal";
  // Links já compartilhados continuam valendo: a imobiliária vê a vitrine nova (publicada ou, sem
  // configuração, a apresentação padrão derivada dos dados públicos). Sem imobiliária, segue o perfil
  // individual de sempre, abaixo.
  const view = personal ? null : await getShowcaseByUser(id);
  if (view) return <ShowcasePublicPage view={view} basePath={`/imobiliaria/${id}`} searchParams={await searchParams} />;
  const profile = await getAgencyProfile(id, personal);
  if (!profile) notFound();
  const viewer = await getSessionUser();
  const { user, organization: org } = profile;
  const business = !!org || user.accountType === "AGENCY";
  const name = org?.name || (business ? user.companyName || user.name : user.name);
  const logo = org ? org.logo : business ? user.logoUrl : user.avatar;
  const cover = org ? org.coverUrl : user.coverUrl;
  const description = org ? org.description : user.publicDescription;
  const location = org ? org.publicLocation : user.publicLocation;
  const phone = org ? org.phone : business ? user.publicPhone : user.phone;
  const whatsapp = org ? org.whatsapp : phone;
  const email = org ? org.email : user.publicEmail;
  const digits = whatsapp?.replace(/\D/g, "");
  const international = digits ? (digits.length <= 11 ? `55${digits}` : digits) : null;
  const contact = international ? `https://wa.me/${international}?text=${encodeURIComponent(`Olá! Vi a vitrine de ${name} no Zhivago e gostaria de informações sobre os imóveis.`)}` : phone ? `tel:${phone.replace(/[^+\d]/g, "")}` : email ? `mailto:${email}` : null;
  // Só canal direto vira botão "Falar com…". Sem canal direto, a orientação diz a verdade: o contato
  // é feito pelo anúncio (antes o botão levava, sem aviso, ao primeiro imóvel da carteira).
  const contactLabel = international ? "WhatsApp" : phone ? "Ligar" : "E-mail";
  const contactHint = profile.listings.length
    ? "Para conversar, abra um imóvel abaixo e use “Conversar com o anunciante”."
    : `${business ? "Esta imobiliária" : "Este anunciante"} ainda não tem imóveis publicados nem contato direto.`;
  const canEdit = !!viewer && !personal && canEditShowcase(profile, viewer);
  const responsible = org?.members.find(member => member.role === "OWNER")?.user ?? user;
  const since = new Date(org?.createdAt || user.createdAt).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join("");
  return <main className={`${styles.main} ${contact ? styles.withContact : ""}`}>
    <nav aria-label="Navegação estrutural" className={styles.breadcrumb}>
      <Link href="/">Início</Link><span aria-hidden="true">/</span><Link href="/imoveis">Imóveis</Link><span aria-hidden="true">/</span><span aria-current="page">{name}</span>
    </nav>
    <header>
      <div className={`${styles.cover} ${cover ? "" : styles.coverEmpty}`}>
        {cover && <Image unoptimized priority src={cover} alt={`Capa de ${name}`} width={1200} height={220} className={styles.coverImage} style={photoPreview(profile.coverBlur)} />}
      </div>
      <div className={styles.identity}>
        <div className={styles.logo}>{logo ? <Image unoptimized src={logo} alt={`Logo de ${name}`} width={104} height={104} /> : <span aria-label={name}>{initials}</span>}</div>
        <div className={styles.company}>
          <h1>{name}</h1>
          {location && <p className={styles.location}><MapPin size={15} aria-hidden="true" />{location}</p>}
          {description && <p className={styles.summary}>{description}</p>}
          <p className={styles.since}>No Zhivago desde {since}</p>
        </div>
        <div className={styles.actions}>
          {contact ? <a className={styles.primary} href={contact} target={international ? "_blank" : undefined} rel="noopener noreferrer"><MessageCircle size={18} />Falar com {business ? "a imobiliária" : "o anunciante"} · {contactLabel}</a> : <p className={styles.since}>{contactHint}</p>}
          <ShareButton title={name} />
          {canEdit && <Link className={styles.edit} href="/configuracoes/imobiliaria"><Pencil size={14} />Editar imobiliária</Link>}
        </div>
      </div>
      {business && <div className={styles.responsible}>
        {responsible.avatar && <Image unoptimized src={responsible.avatar} alt="" width={32} height={32} />}
        <span>Responsável: <strong>{responsible.name}</strong></span>
      </div>}
    </header>
    <ShowcaseTabs profile={profile} />
    {contact && <div className={styles.mobileContact}><a href={contact} target={international ? "_blank" : undefined} rel="noopener noreferrer" className={styles.primary}><MessageCircle size={18} />Falar com {business ? "a imobiliária" : "o anunciante"} · {contactLabel}</a></div>}
  </main>;
}
