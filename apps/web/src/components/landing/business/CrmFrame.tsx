import type { ReactNode } from "react";
import { Bell, Building, ChatBubble, ClipboardCheck, Group, HomeSimple, Store, Users, ViewColumns3 } from "@/components/icons";
import { DEMO_AGENCY } from "./demo-data";
import styles from "./CrmFrame.module.css";

// Mesmos grupos, nomes e ícones do menu real (components/workspace/WorkspaceShell.tsx).
const GROUPS = [
  { title: "Atendimento", items: [
    { key: "geral", label: "Visão geral", icon: HomeSimple },
    { key: "pendencias", label: "Pendências", icon: Bell },
    { key: "conversas", label: "Conversas", icon: ChatBubble },
    { key: "contatos", label: "Contatos", icon: Group },
    { key: "funil", label: "Funil de oportunidades", icon: ViewColumns3 },
    { key: "fichas", label: "Fichas de interesse", icon: ClipboardCheck },
  ] },
  { title: "Portfólio", items: [
    { key: "imoveis", label: "Imóveis", icon: Building },
    { key: "vitrine", label: "Minha vitrine", icon: Store },
  ] },
  { title: "Gestão", items: [{ key: "equipe", label: "Equipe", icon: Users }] },
];

/** Moldura do CRM: menu lateral atual à esquerda (só ilustração) e o conteúdo da demonstração. */
export function CrmFrame({ active, title, children, className = "" }: { active: string; title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`${styles.frame} ${className}`}>
      <div className={styles.sidebar} aria-hidden="true">
        <p className={styles.logo}>zhiv<span>a</span>go</p>
        <p className={styles.agency}><b>IH</b>{DEMO_AGENCY}</p>
        {GROUPS.map((group) => (
          <div key={group.title} className={styles.group}>
            <p>{group.title}</p>
            {group.items.map(({ key, label, icon: Icon }) => (
              <span key={key} data-active={key === active}><Icon size={16} />{label}</span>
            ))}
          </div>
        ))}
      </div>
      <div className={styles.body}>
        <p className={styles.title}>{title}</p>
        {children}
      </div>
    </div>
  );
}
