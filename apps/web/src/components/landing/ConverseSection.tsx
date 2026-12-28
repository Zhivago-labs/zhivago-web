"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Handshake } from "@/components/icons";
import shared from "./shared.module.css";
import { PHOTOS } from "./photos";
import styles from "./ConverseSection.module.css";

type Step = { from: "me" | "them"; text: string } | { card: "offer" | "stay"; title: string; value: string; status: string };

// Conversas de exemplo, no que o chat faz em cada modalidade: proposta de valor na venda e no
// aluguel mensal; pedido de reserva com datas na temporada. A visita é combinada por mensagem.
const TALKS: { key: string; label: string; listing: string; steps: Step[] }[] = [
  {
    key: "venda",
    label: "Comprar",
    listing: "Casa com piscina · Venda",
    steps: [
      { from: "me", text: "Olá! Gostei muito da casa. Dá para visitar no sábado?" },
      { from: "them", text: "Dá, sim. Sábado às 10h fica bom para você?" },
      { from: "me", text: "Combinado, sábado às 10h!" },
      { card: "offer", title: "Proposta enviada", value: "R$ 1.780.000", status: "Aguardando resposta" },
    ],
  },
  {
    key: "aluguel",
    label: "Alugar",
    listing: "Casa com piscina · Aluguel mensal",
    steps: [
      { from: "me", text: "Oi! A casa ainda está disponível? Queria conhecer durante a semana." },
      { from: "them", text: "Está. Quinta às 17h funciona?" },
      { from: "me", text: "Perfeito, quinta às 17h." },
      { card: "offer", title: "Proposta enviada", value: "R$ 7.200 / mês", status: "Aguardando resposta" },
    ],
  },
  {
    key: "temporada",
    label: "Temporada",
    listing: "Casa com piscina · Temporada",
    steps: [
      { from: "me", text: "Olá! Somos quatro pessoas. A casa fica livre no feriado?" },
      { from: "them", text: "Fica, sim. Envie o pedido com as datas que eu confirmo por aqui." },
      { card: "stay", title: "Pedido de reserva", value: "4 a 7 de junho · 3 noites", status: "Confirmado por quem anuncia" },
    ],
  },
];

const CARD_ICONS = { offer: Handshake, stay: CalendarDays };

export function ConverseSection() {
  const [active, setActive] = useState(TALKS[0]!.key);
  const talk = TALKS.find((item) => item.key === active)!;

  return (
    <section className={shared.section} aria-labelledby="converse-title">
      <div className={`${shared.wrap} ${styles.inner}`}>
        <div className={styles.copy}>
          <h2 id="converse-title" className={styles.title}>
            <span>Encontre.</span> <span>Converse.</span> <span>Negocie.</span>
          </h2>
          <p className={shared.sectionSub}>
            Tire dúvidas, combine a visita e envie sua proposta na mesma conversa, direto com quem anuncia.
          </p>
          <Link href="/imoveis" className={shared.textLink}>
            Encontrar um imóvel
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        <div className={styles.photo}>
          <Image
            src={PHOTOS.varanda} placeholder="blur"
            alt="Varanda com pergolado de madeira, sofás claros e jardim ao fundo"
            fill
            sizes="(max-width: 760px) 100vw, 45vw"
          />
        </div>

        <div className={styles.chat}>
          <div className={styles.switch} role="group" aria-label="Ver exemplo de conversa para">
            {TALKS.map((item) => (
              <button key={item.key} type="button" aria-pressed={item.key === active} onClick={() => setActive(item.key)}>
                {item.label}
              </button>
            ))}
          </div>
          <div className={styles.head}>
            <Image src={PHOTOS.piscina} placeholder="blur" alt="" width={52} height={52} sizes="52px" />
            <div>
              <strong>Luciana, corretora</strong>
              <span>{talk.listing}</span>
            </div>
          </div>
          <ol className={styles.messages} aria-live="polite">
            {talk.steps.map((step) => {
              if ("card" in step) {
                const Icon = CARD_ICONS[step.card];
                return (
                  <li key={step.title} className={styles.card}>
                    <Icon size={22} aria-hidden="true" />
                    <div>
                      <span>{step.title}</span>
                      <strong>{step.value}</strong>
                      <small>{step.status}</small>
                    </div>
                  </li>
                );
              }
              return (
                <li key={step.text} className={step.from === "me" ? styles.me : styles.them}>
                  <span className={shared.srOnly}>{step.from === "me" ? "Você: " : "Luciana: "}</span>
                  {step.text}
                </li>
              );
            })}
          </ol>
          <p className={styles.caption}>Conversa ilustrativa, com pessoas e valores de exemplo.</p>
        </div>
      </div>
    </section>
  );
}
