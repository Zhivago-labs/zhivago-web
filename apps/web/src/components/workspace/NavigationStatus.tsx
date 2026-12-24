"use client";
import { useNavigationStatus } from "./navigation-status";
import styles from "./NavigationStatus.module.css";

/** Barra fina + aviso para leitor de tela. Montado uma única vez, na casca do CRM. */
export function NavigationStatus() {
  const { bar, message } = useNavigationStatus();
  return <>
    <div className={styles.bar} data-active={bar || undefined} aria-hidden="true"><i /></div>
    <div className={styles.srOnly} role="status">{message}</div>
  </>;
}
