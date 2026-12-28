import type { ReactNode } from "react";
import { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowLeft } from "@/components/icons";
import { fraunces, inter } from "@/components/landing/fonts";
import { PHOTOS } from "@/components/landing/photos";
import rootStyles from "@/app/page.module.css";
import styles from "./AuthLayout.module.css";

const PANELS = {
  home: { src: PHOTOS.varanda, position: "42% 50%", phrase: "Seu lugar começa aqui." },
  signup: { src: PHOTOS.sala, position: "58% 50%", phrase: "Seu lugar começa aqui." },
  agency: { src: PHOTOS.fachada, position: "62% 50%", phrase: "Sua imobiliária, conectada desde o primeiro contato." },
} as const;

/** Ponto transparente: no celular o painel some e nenhuma foto é baixada. */
const BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

const LINKS = [
  { href: "/termos", label: "Termos" },
  { href: "/privacidade", label: "Privacidade" },
  { href: "/ajuda", label: "Ajuda" },
];

/**
 * Página de acesso: foto à esquerda (só em telas largas) e formulário à direita, com rolagem natural.
 * `topAction` troca o "Voltar ao início" para quem ainda não terminou o cadastro: a home devolveria a
 * pessoa para cá.
 */
export function AuthLayout({ panel = "home", title, subtitle, topAction, children }: {
  panel?: keyof typeof PANELS;
  title: ReactNode;
  subtitle?: ReactNode;
  topAction?: ReactNode;
  children: ReactNode;
}) {
  const { src, position, phrase } = PANELS[panel];
  // A foto preenche a altura da tela, então a largura útil dela depende também da altura.
  const { props: photo } = getImageProps({ src, alt: "", placeholder: "blur", sizes: "max(55vw, 150vh)", style: { objectFit: "cover", objectPosition: position } });
  const logo = <>zhiv<span>a</span>go</>;

  return (
    <div className={`${rootStyles.landingRoot} ${fraunces.variable} ${inter.variable} ${styles.root}`}>
      <div className={styles.content}>
        <header className={styles.top}>
          {!topAction ? (
            <>
              <Link href="/" className={styles.logo} aria-label="Zhivago, página inicial">{logo}</Link>
              <Link href="/" className={styles.back}>
                <ArrowLeft size={16} aria-hidden="true" />
                Voltar ao início
              </Link>
            </>
          ) : (
            <>
              <span className={styles.logo} role="img" aria-label="Zhivago">{logo}</span>
              {topAction}
            </>
          )}
        </header>

        <main className={styles.main}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          {children}
        </main>

        {/* Em nova aba: sair da página apagaria o que já foi preenchido. */}
        <footer className={styles.footer}>
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a>
          ))}
        </footer>
      </div>

      <div className={styles.panel}>
        <picture key={src.src}>
          <source media="(min-width: 960px)" srcSet={photo.srcSet} sizes={photo.sizes} />
          <img src={BLANK} alt="" fetchPriority="high" style={photo.style} />
        </picture>
        <p className={styles.phrase}>{phrase}</p>
      </div>
    </div>
  );
}
