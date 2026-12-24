"use client";

import Link from "next/link";
import { ArrowRight, CalendarRange, Handshake, Heart, MessageCircle, Plus, Search } from "@/components/icons";
import { useChatSocket } from "@/components/chat/ChatSocketProvider";
import { useFavorites } from "@/components/favorites/FavoritesContext";
import styles from "./PersonalActivity.module.css";

/** Painel de quem ainda não anuncia: atalhos do que a pessoa salvou, conversou e pediu. */
export function PersonalActivity({ name }: { name: string }) {
  const { openSidebar, unreadCount } = useChatSocket();
  const { favorites } = useFavorites();
  return (
    <div className={styles.wrap}>
      <header className={styles.header}>
        <div>
          <h1>Minha atividade</h1>
          <p>Olá, {name.split(" ")[0]}. Retome sua busca de onde parou.</p>
        </div>
        <Link href="/imoveis" className={styles.explore}><Search size={16} aria-hidden="true" />Explorar imóveis</Link>
      </header>

      <ul className={styles.list}>
        <li>
          <Link href="/favoritos">
            <Heart size={20} aria-hidden="true" />
            <span><strong>Favoritos</strong><small>{favorites.length === 0 ? "Nenhum imóvel salvo ainda" : `${favorites.length} ${favorites.length === 1 ? "imóvel salvo" : "imóveis salvos"} neste navegador`}</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>
        <li>
          <button type="button" onClick={() => openSidebar()}>
            <MessageCircle size={20} aria-hidden="true" />
            <span><strong>Mensagens</strong><small>{unreadCount === 0 ? "Conversas com anunciantes" : `${unreadCount} ${unreadCount === 1 ? "não lida" : "não lidas"}`}</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </li>
        <li>
          <Link href="/imoveis-comprados">
            <Handshake size={20} aria-hidden="true" />
            <span><strong>Propostas e acordos</strong><small>Compra e aluguel mensal</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>
        <li>
          <Link href="/minhas-reservas">
            <CalendarRange size={20} aria-hidden="true" />
            <span><strong>Minhas reservas</strong><small>Estadias de temporada que você solicitou</small></span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </li>
      </ul>

      <section className={styles.announce}>
        <div>
          <h2>Tem um imóvel para anunciar?</h2>
          <p>Use esta mesma conta. Os números do anúncio aparecem aqui depois do primeiro cadastro.</p>
        </div>
        <Link href="/anuncios/novo"><Plus size={16} aria-hidden="true" />Anunciar imóvel</Link>
      </section>
    </div>
  );
}
