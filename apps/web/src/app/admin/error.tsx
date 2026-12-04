"use client";

import Link from "next/link";
import { AlertCircle } from "@/components/icons";
import styles from "./page.module.css";

export default function AdminError({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <main className={styles.routeStatus}>
      <section className={styles.panel}>
        <span className={styles.tileIcon} data-tone="warning"><AlertCircle size={23} /></span>
        <h1>Não foi possível carregar esta tela</h1>
        <p>Tente carregar os dados novamente.</p>
        <div className={styles.actions}>
          <button className={styles.primaryButton} type="button" onClick={unstable_retry}>Tentar novamente</button>
          <Link href="/admin" className={styles.secondaryButton}>Visão geral</Link>
        </div>
      </section>
    </main>
  );
}
