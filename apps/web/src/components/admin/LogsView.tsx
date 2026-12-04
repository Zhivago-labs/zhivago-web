import Link from "next/link";
import { getAdminLogs } from "@/lib/admin-api";
import { dateTime, Filters, Identity, Pagination, Records } from "./AdminUI";
import { adminHref } from "./admin-navigation";
import { auditAction, auditTargets } from "./audit-labels";
import styles from "@/app/admin/page.module.css";

export async function LogsView({ token, page, target }: { token: string; page: number; target: string }) {
  const { logs, total, totalPages } = await getAdminLogs(token, page, target);
  const rows = logs.map((log) => ({
    id: log.id, cells: [
      <Identity key="acao" name={auditAction(log.action)} detail={auditTargets.find((item) => item.value === log.targetType)?.label ?? log.targetType} />,
      <Identity key="responsavel" name={log.admin.name} detail={log.admin.email} />,
      <time key="data" dateTime={log.createdAt}>{dateTime.format(new Date(log.createdAt))}</time>,
      log.targetId ? (log.targetType === "LISTING" && log.action !== "LISTING_DELETE" ? (
        <Link key="alvo" href={adminHref("moderation", { listing: log.targetId })} className={styles.textLink}>Ver anúncio</Link>
      ) : <code key="alvo">{log.targetId}</code>) : "—",
      <div key="detalhes" className={styles.auditDetails}>
        {log.reason && <p>{log.reason}</p>}
        {log.metadata && <details><summary>Ver dados da ação</summary><pre>{JSON.stringify(log.metadata, null, 2)}</pre></details>}
        {!log.reason && !log.metadata && "—"}
      </div>,
    ],
  }));
  return (
    <div className={styles.stack}>
      <div className={styles.toolbar}><Filters view="logs" label="Tipo de registro" param="target" options={auditTargets} current={target} /></div>
      <Records title="Histórico de ações" total={total} columns={["Ação", "Responsável", "Data e hora", "Registro", "Detalhes"]}
        rows={rows} empty="Nenhuma ação encontrada"
        footer={<Pagination view="logs" query={{ target }} page={page} totalPages={totalPages} />} />
    </div>
  );
}
