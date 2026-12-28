"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Xmark } from "@/components/icons";
import styles from "./LandingNav.module.css";

const LINKS = [
  { href: "/imoveis", label: "Explorar" },
  { href: "/anuncios/novo", label: "Anunciar" },
  { href: "/para-imobiliarias", label: "Para imobiliárias" },
  { href: "/favoritos", label: "Favoritos" },
];

/** `account`: para onde vai quem já está conectado (a home redireciona, a página empresarial não). */
export function LandingNav({ current, account }: { current?: string; account?: { href: string; label: string } }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => setMenuOpen(false);

  // Fecha o menu mobile com Esc, e ao redimensionar pra além do breakpoint mobile.
  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 821px)");
    const handleResize = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    desktop.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      desktop.removeEventListener("change", handleResize);
    };
  }, [menuOpen]);

  const entry = account ?? { href: "/login", label: "Entrar" };

  return (
    <nav className={styles.nav} aria-label="Principal">
      <div className={styles.navInner}>
        <Link href="/" className={styles.logo} aria-label="Zhivago, página inicial">
          zhiv<span>a</span>go
        </Link>
        <div className={styles.navLinks}>
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={styles.navLink} aria-current={current === link.href ? "page" : undefined}>
              {link.label}
            </Link>
          ))}
          <Link href={entry.href} className={styles.navEntry}>
            {entry.label}
          </Link>
          <button
            type="button"
            className={styles.menuToggle}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={menuOpen}
            aria-controls="landing-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <Xmark size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="landing-menu" className={styles.mobilePanel} data-open={menuOpen}>
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href} onClick={close} aria-current={current === link.href ? "page" : undefined}>
            {link.label}
          </Link>
        ))}
        {!account && (
          <Link href="/cadastro" onClick={close}>
            Criar conta
          </Link>
        )}
      </div>
    </nav>
  );
}
