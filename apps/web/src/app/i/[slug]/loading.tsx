import { LoadingState } from "@/components/feedback/LoadingState";
import styles from "../../imobiliaria/[id]/page.module.css";
export default function Loading() { return <main className={styles.main}><LoadingState title="Carregando vitrine…" description="Buscando a imobiliária e os imóveis publicados." variant="profile" /></main>; }
