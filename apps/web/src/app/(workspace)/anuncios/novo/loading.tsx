import { InlineLoading } from "@/components/feedback/InlineLoading";
import styles from "@/components/feedback/Feedback.module.css";
export default function Loading() { return <main className={styles.page}><InlineLoading>Carregando formulário…</InlineLoading></main>; }
