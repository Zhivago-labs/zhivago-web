"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Building2, Check, User } from "@/components/icons";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { profileOfPath, type Profile } from "@/lib/profile";
import { ROLE_LABELS } from "@/lib/role-labels";
import styles from "./Profile.module.css";

/**
 * Seletor de perfil: a mesma conta, como pessoa ou pela imobiliária. Só aparece com vínculo ativo. Em
 * página neutra (busca, imóvel) a troca é no lugar; nas demais, leva à área do perfil escolhido.
 */
export function ProfileSwitcher({ userName, onNavigate }: { userName: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { membership, profile, switchProfile, workspaceActive } = useChatSocket();
  if (!membership) return null;
  const neutral = profileOfPath(pathname, workspaceActive) === null;
  const options: { id: Profile; href: string; icon: typeof User; title: string; detail: string }[] = [
    { id: "personal", href: neutral ? pathname : "/dashboard", icon: User, title: "Meu perfil pessoal", detail: userName },
    { id: "organization", href: "/empresa", icon: Building2, title: membership.name, detail: ROLE_LABELS[membership.role] ?? membership.role },
  ];
  return (
    <div className={styles.switcher} role="group" aria-label="Perfil em uso">
      <p className={styles.switcherLabel}>Usar o Zhivago como</p>
      {options.map(({ id, href, icon: Icon, title, detail }) => {
        const current = id === profile;
        const content = <>
          <Icon size={16} aria-hidden="true" />
          <span className={styles.optionText}><strong>{title}</strong><small>{current ? `${detail} · em uso` : detail}</small></span>
          {current && <Check size={16} className={styles.current} aria-hidden="true" />}
        </>;
        if (current) return <div key={id} className={styles.option} aria-current="true">{content}</div>;
        // Troca no lugar: a página do imóvel continua aberta, com o que já foi preenchido.
        if (id === "personal" && neutral) return <button key={id} type="button" className={styles.option} onClick={() => { switchProfile(id); onNavigate?.(); }}>{content}</button>;
        return <Link key={id} href={href} className={styles.option} onClick={() => { switchProfile(id); onNavigate?.(); }}>{content}</Link>;
      })}
    </div>
  );
}
