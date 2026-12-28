"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, ClipboardCheck, HomeSimple, Group, ViewColumns3, Building, ChatBubble, Calendar, Settings, Plus, Menu, Xmark, ArrowLeft, User, LogOut, NavArrowLeft, NavArrowRight, Users, Store } from "@/components/icons";
import type { MyOrganization } from "@/lib/organizations-api";
import type { SessionUser } from "@/lib/session";
import { logoutAction } from "@/lib/actions/auth";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ProfileSwitcher } from "@/components/profile/ProfileSwitcher";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import logoImage from "../../../public/images/system/logo-440.webp";
import styles from "./Workspace.module.css";
import { ROLE_LABELS } from "@/lib/role-labels";
import { SIDEBAR_COOKIE } from "./sidebar-cookie";
import { LinkPending } from "./navigation-status";
import { NavigationStatus } from "./NavigationStatus";
import { WorkspaceRoleContext } from "./role-context";
import { StalledTransitionGuard } from "./StalledTransitionGuard";

export function WorkspaceShell({ membership, user, hasSeason, initialCollapsed = false, children }: { membership: MyOrganization; user: SessionUser; hasSeason: boolean; initialCollapsed?: boolean; children: React.ReactNode }) {
  const pathname = usePathname();
  const { setWorkspaceActive, unreadCount } = useChatSocket();
  useEffect(() => {
    setWorkspaceActive(true);
    return () => setWorkspaceActive(false);
  }, [setWorkspaceActive]);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useDialogFocus(menuRef, open, () => setOpen(false));
  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 901px)");
    const closeOnResize = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnResize);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      desktop.removeEventListener("change", closeOnResize);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);
  // Recolher/expandir a barra lateral no desktop; a escolha fica num cookie (lido no layout).
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`;
  }
  const company = membership.organization;
  const identity = useMemo(() => ({ role: membership.role, company: company.name }), [membership.role, company.name]);
  const canCreate = ["OWNER", "ADMIN", "BROKER"].includes(membership.role);
  const canConfigure = ["OWNER", "ADMIN"].includes(membership.role);
  // Navegação agrupada pela rotina: Atendimento (o dia a dia), Portfólio e Gestão. O nome de cada
  // item é o mesmo do título da página que ele abre.
  const groups: { title: string; links: { href: string; label: string; icon: typeof HomeSimple; badge?: number }[] }[] = [
    { title: "Atendimento", links: [
      { href: "/empresa", label: "Visão geral", icon: HomeSimple },
      { href: "/empresa/precisa-de-mim", label: "Pendências", icon: Bell },
      { href: "/empresa/mensagens", label: "Conversas", icon: ChatBubble, badge: unreadCount },
      { href: "/empresa/contatos", label: "Contatos", icon: Group },
      { href: "/imobiliaria", label: "Funil de oportunidades", icon: ViewColumns3 },
      { href: "/empresa/fichas", label: "Fichas de interesse", icon: ClipboardCheck },
    ] },
    { title: "Portfólio", links: [
      { href: "/empresa/imoveis", label: "Imóveis", icon: Building },
      ...(hasSeason ? [{ href: "/empresa/reservas", label: "Reservas / Temporada", icon: Calendar }] : []),
      ...(canConfigure ? [{ href: "/empresa/vitrine", label: "Minha vitrine", icon: Store }] : []),
    ] },
    { title: "Gestão", links: [
      { href: "/equipe", label: "Equipe", icon: Users },
      ...(canConfigure ? [{ href: "/configuracoes/imobiliaria", label: "Configurações", icon: Settings }] : []),
    ] },
  ];
  const tip = (label: string) => (collapsed ? label : undefined);
  const fullBleed = pathname === "/empresa/mensagens";
  return <div className={`${styles.shell} ${collapsed ? styles.collapsed : ""} ${fullBleed ? styles.fullBleed : ""}`} data-workspace="true">
    <a href="#workspace-content" className={styles.skip}>Ir para o conteúdo</a>
    <div className={styles.mobileBar}><Link href="/empresa">Zhivago · {company.name}</Link><div className={styles.mobileBell}><NotificationBell /></div><button type="button" aria-expanded={open} aria-controls="company-navigation" aria-label={open ? "Fechar navegação" : "Abrir navegação"} onClick={() => setOpen(!open)}>{open ? <Xmark /> : <Menu />}</button></div>
    <div ref={menuRef} id="company-navigation" role={open ? "dialog" : "complementary"} aria-modal={open || undefined} aria-label="Menu da imobiliária" className={`${styles.sidebar} ${open ? styles.sidebarOpen : ""}`}>
      <div className={styles.sidebarTop}>
        {open && <button className={styles.closeMenu} type="button" onClick={() => setOpen(false)} aria-label="Fechar menu"><Xmark aria-hidden="true" /></button>}
        <Link href="/empresa" onNavigate={() => setOpen(false)} className={styles.brand}><Image priority src={logoImage} unoptimized alt="Zhivago" width={132} height={40} /></Link>
        <div className={styles.sidebarBell}><NotificationBell placement="sidebar" /></div>
        <button type="button" className={styles.collapseToggle} onClick={toggleCollapsed} aria-expanded={!collapsed} aria-controls="company-navigation" aria-label={collapsed ? "Expandir menu lateral" : "Recolher menu lateral"} title={collapsed ? "Expandir menu" : "Recolher menu"}>
          {collapsed ? <NavArrowRight width={18} height={18} aria-hidden="true" /> : <NavArrowLeft width={18} height={18} aria-hidden="true" />}
        </button>
      </div>
      <div className={styles.companyIdentity} title={tip(company.name)}>{company.logo ? <Image unoptimized src={company.logo} alt="" width={32} height={32} /> : <span>{company.name.split(/\s+/).slice(0,2).map(word => word[0]).join("").toUpperCase()}</span>}<div className={styles.label}><strong>{company.name}</strong><small>{ROLE_LABELS[membership.role] ?? "Equipe"}</small></div></div>
      {canCreate && <Link href="/anuncios/novo" className={styles.newListing} onNavigate={() => setOpen(false)} title={tip("Novo anúncio")} aria-label={collapsed ? "Novo anúncio" : undefined}><Plus width={18} height={18} aria-hidden="true" /><span className={styles.label}>Novo anúncio</span><LinkPending /></Link>}
      <nav aria-label="Área da imobiliária" className={styles.nav}>{groups.map((group) => group.links.length > 0 && (
        <div key={group.title} className={styles.navGroup}>
          <span className={styles.navTitle}>{group.title}</span>
          {group.links.map(({ href, label, icon: Icon, badge }) => {
            const active = href === "/empresa" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`) || (href === "/empresa/imoveis" && pathname.startsWith("/anuncios")) || (href === "/imobiliaria" && pathname.startsWith("/imobiliaria"));
            const name = badge ? `${label}, ${badge} não lidas` : label;
            return <Link href={href} key={href} aria-current={active ? "page" : undefined} onNavigate={() => setOpen(false)} title={tip(label)} aria-label={collapsed || badge ? name : undefined}>
              <Icon width={18} height={18} strokeWidth={1.5} aria-hidden="true" />
              <span className={styles.label}>{label}</span>
              <LinkPending />
              {badge ? <span className={styles.navBadge} aria-hidden="true">{badge > 99 ? "99+" : badge}</span> : null}
            </Link>;
          })}
        </div>
      ))}</nav>
      <Link href="/imoveis" onNavigate={() => setOpen(false)} className={styles.publicLink} title={tip("Voltar ao site público")} aria-label={collapsed ? "Voltar ao site público" : undefined}><ArrowLeft width={18} height={18} aria-hidden="true" /><span className={styles.label}>Voltar ao site público</span></Link>
      <details className={styles.personal} onToggle={(e) => { if (!e.currentTarget.open) return; if (collapsed) toggleCollapsed(); e.currentTarget.scrollIntoView({ block: "end" }); }}><summary title={tip(user.name)} aria-label={collapsed ? `Conta pessoal de ${user.name}` : undefined}>{user.avatar ? <Image unoptimized src={user.avatar} alt="" width={32} height={32} /> : <User width={24} height={24} />}<span className={styles.label}>{user.name}<small>Trocar de perfil ou sair</small></span></summary><ProfileSwitcher userName={user.name} onNavigate={() => setOpen(false)} /><Link href="/configuracoes" onNavigate={() => setOpen(false)}>Minha conta<LinkPending /></Link><form action={logoutAction}><button type="submit"><LogOut width={18} height={18} />Sair</button></form></details>
    </div>
    {open && <button className={styles.scrim} aria-label="Fechar navegação" onClick={() => setOpen(false)} />}
    <div id="workspace-content" tabIndex={-1} className={styles.content}><WorkspaceRoleContext value={identity}>{children}</WorkspaceRoleContext></div>
    <NavigationStatus />
    <StalledTransitionGuard />
  </div>;
}
