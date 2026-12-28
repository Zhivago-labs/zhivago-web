"use client";

import { useState } from "react";
import { completeOnboardingAction, logoutAction } from "@/lib/actions/auth";
import { leaveTo } from "@/lib/leave-to";
import { AgencyFields, agencyErrors } from "./AgencyFields";
import { AuthLayout } from "./AuthLayout";
import { ChoiceGroup, FormAlert, SubmitButton, TextField, useAuthForm } from "./AuthFields";
import styles from "./AuthForm.module.css";
import layoutStyles from "./AuthLayout.module.css";

type UsageType = "INDIVIDUAL" | "AGENCY";
type AgencyMode = "create" | "join";

const USAGES: { value: UsageType; title: string; text: string }[] = [
  { value: "INDIVIDUAL", title: "Uso pessoal", text: "Encontre, favorite e anuncie seus próprios imóveis." },
  { value: "AGENCY", title: "Imobiliária ou corretor", text: "Gerencie imóveis, equipe, vitrine e oportunidades." },
];
const MODES: { value: AgencyMode; title: string }[] = [
  { value: "create", title: "Criar minha imobiliária" },
  { value: "join", title: "Tenho um código de convite" },
];

export function OnboardingForm({ firstName, next, inviteCode, initialUsage = "INDIVIDUAL" }: {
  firstName: string;
  next?: string;
  inviteCode?: string;
  initialUsage?: UsageType;
}) {
  // Quem chega por um link de convite (/entrar-imobiliaria?codigo=...) já vem em "Tenho um código".
  const [usage, setUsage] = useState<UsageType>(inviteCode ? "AGENCY" : initialUsage);
  const [agencyMode, setAgencyMode] = useState<AgencyMode>(inviteCode ? "join" : "create");
  const agency = usage === "AGENCY";
  const joining = agency && agencyMode === "join";

  const { errors, setErrors, alert, setAlert, pending, formProps } = useAuthForm({
    validate: (data) => {
      if (joining) return String(data.get("code") ?? "").trim() ? {} : { code: "Digite o código de convite." };
      return agency ? agencyErrors(data) : {};
    },
    submit: async (data) => {
      const result = await completeOnboardingAction(undefined, data);
      if (result && "redirectTo" in result) return leaveTo(result.redirectTo);
      if (!result?.error) return;
      if (result.field && ["companyName", "document", "creci"].includes(result.field)) setErrors({ [result.field]: result.error });
      else setAlert(result.error);
    },
  });

  return (
    <AuthLayout
      panel={agency ? "agency" : "home"}
      title={`Olá, ${firstName}!`}
      subtitle="Para terminar, conte como você vai usar o Zhivago."
      topAction={<form action={logoutAction}><button type="submit" className={layoutStyles.back}>Sair</button></form>}
    >
      <form {...formProps} className={styles.form}>
        {next && <input type="hidden" name="next" value={next} />}
        <ChoiceGroup name="accountType" legend="Tipo de uso" value={usage} onChange={setUsage} options={USAGES} />
        {agency && <ChoiceGroup name="agencyMode" legend="Como você vai entrar" value={agencyMode} onChange={setAgencyMode} options={MODES} />}

        {joining && (
          <TextField
            name="code"
            label="Código de convite"
            placeholder="ABCD-2345"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            defaultValue={inviteCode}
            className={styles.codeInput}
            error={errors.code}
            hint={<p className={styles.hint}>Peça o código ao dono ou administrador. Você entra como corretor quando ele aprovar o pedido.</p>}
          />
        )}
        <div className={styles.group} hidden={!agency || joining}>
          <AgencyFields errors={errors} />
        </div>

        <p className={styles.legal}>
          Ao continuar, você aceita os{" "}
          <a href="/termos" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e a{" "}
          <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.
        </p>
        <FormAlert>{alert}</FormAlert>
        <SubmitButton pending={pending} busyLabel="Salvando…">{joining ? "Concordar e enviar pedido" : "Concordar e continuar"}</SubmitButton>
      </form>
    </AuthLayout>
  );
}
