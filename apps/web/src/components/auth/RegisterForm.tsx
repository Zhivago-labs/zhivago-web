"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { registerAction } from "@/lib/actions/auth";
import { leaveTo } from "@/lib/leave-to";
import { isValidEmail } from "@/lib/auth-validation";
import shared from "@/components/landing/shared.module.css";
import { AgencyFields, agencyErrors } from "./AgencyFields";
import { AuthLayout } from "./AuthLayout";
import { ChoiceGroup, FormAlert, NewPasswordFields, SubmitButton, TextField, newPasswordErrors, useAuthForm, type FieldErrors } from "./AuthFields";
import { GoogleSignInButton } from "./GoogleSignInButton";
import styles from "./AuthForm.module.css";

type AccountType = "INDIVIDUAL" | "AGENCY";

const PROFILES: { value: AccountType; title: string; text: string }[] = [
  { value: "INDIVIDUAL", title: "Pessoa física", text: "Encontre, favorite e anuncie imóveis." },
  { value: "AGENCY", title: "Imobiliária", text: "Gerencie seus imóveis, equipe, vitrine e oportunidades." },
];
const STEPS = ["Dados da imobiliária", "Dados de acesso"];
const FIRST_STEP_FIELDS = ["name", "companyName", "document", "creci"];

/**
 * Pessoa física: uma etapa. Imobiliária: duas, no mesmo formulário. Os campos da outra etapa só ficam
 * escondidos, então voltar não apaga nada; nada é enviado nem guardado antes do botão final.
 */
export function RegisterForm({ next, initialType = "INDIVIDUAL" }: { next?: string; initialType?: AccountType }) {
  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [step, setStep] = useState(1);
  const stepTitle = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const agency = accountType === "AGENCY";
  const showFirst = !agency || step === 1;
  const showAccess = !agency || step === 2;

  const goTo = (target: number) => {
    moved.current = true;
    setStep(target);
  };
  useEffect(() => {
    if (moved.current) stepTitle.current?.focus();
  }, [step]);

  const loginHref = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  const { errors, setErrors, alert, setAlert, pending, formProps } = useAuthForm({
    validate: (data) => {
      const first: FieldErrors = {
        ...(String(data.get("name")).trim().length < 2 ? { name: agency ? "Digite o nome do responsável." : "Digite seu nome completo." } : {}),
        ...(agency ? agencyErrors(data) : {}),
      };
      if (agency && step === 1) {
        if (Object.keys(first).length > 0) return first;
        goTo(2);
        return null;
      }
      return {
        ...first,
        ...(!isValidEmail(String(data.get("email"))) ? { email: "Digite um e-mail válido, como nome@email.com." } : {}),
        ...newPasswordErrors(data, "password"),
      };
    },
    submit: async (data) => {
      const result = await registerAction(undefined, data);
      if (result && "redirectTo" in result) return leaveTo(result.redirectTo);
      if (!result?.error) return;
      const { error, field } = result;
      if (field === "email") {
        setErrors({ email: <>{error} <Link href={loginHref}>Entrar com esta conta</Link></> });
      } else if (field && (FIRST_STEP_FIELDS.includes(field) || field === "password")) {
        setErrors({ [field]: error });
        if (agency && field !== "password") goTo(1);
      } else {
        setAlert(error);
      }
    },
  });

  return (
    <AuthLayout
      panel={agency ? "agency" : "signup"}
      title="Crie sua conta no Zhivago."
      subtitle={showFirst ? "Escolha como você quer usar a plataforma." : undefined}
    >
      <form {...formProps} className={styles.form}>
        {next && <input type="hidden" name="next" value={next} />}

        <div className={styles.group} hidden={!showFirst}>
          <ChoiceGroup name="accountType" legend="Como você quer usar o Zhivago" value={accountType} onChange={setAccountType} options={PROFILES} />
        </div>

        {agency && (
          <div>
            <h2 ref={stepTitle} tabIndex={-1} className={styles.stepTitle}>
              Etapa {step} de 2<span className={shared.srOnly}>: {STEPS[step - 1]}</span>
            </h2>
            <ol className={styles.steps} aria-label="Etapas do cadastro">
              {STEPS.map((label, index) => (
                <li key={label} aria-current={step === index + 1 ? "step" : undefined}>{label}</li>
              ))}
            </ol>
          </div>
        )}

        <div className={styles.group} hidden={!showFirst}>
          <TextField name="name" label={agency ? "Nome do responsável" : "Nome completo"} autoComplete="name" error={errors.name} />
          {/* Continua montado para trocar de perfil sem perder o que já foi digitado. */}
          <div className={styles.group} hidden={!agency}>
            <AgencyFields errors={errors} />
          </div>
        </div>

        <div className={styles.group} hidden={!showAccess}>
          <TextField name="email" label={agency ? "E-mail de acesso" : "E-mail"} type="email" inputMode="email" autoComplete="email" error={errors.email} />
          <NewPasswordFields name="password" label="Senha" errors={errors} />
          <p className={styles.legal}>
            Ao criar a conta, você aceita os{" "}
            <a href="/termos" target="_blank" rel="noopener noreferrer">Termos de Uso</a> e a{" "}
            <a href="/privacidade" target="_blank" rel="noopener noreferrer">Política de Privacidade</a>.
          </p>
        </div>

        <FormAlert>{alert}</FormAlert>

        <div className={styles.actions}>
          <SubmitButton pending={pending} busyLabel={agency ? "Criando imobiliária…" : "Criando conta…"}>
            {!agency ? "Concordar e criar conta" : step === 1 ? "Continuar" : "Concordar e criar imobiliária"}
          </SubmitButton>
          {!showFirst && (
            <button type="button" className={`${shared.btnOutline} ${styles.secondary}`} onClick={() => goTo(1)} disabled={pending}>Voltar</button>
          )}
        </div>

        {showFirst && (
          <>
            <div className={styles.divider}>ou</div>
            <GoogleSignInButton next={next} agency={agency} />
            {agency && <p className={styles.legal}>Com o Google, você informa os dados da imobiliária logo depois de entrar.</p>}
          </>
        )}

        <p className={styles.switch}>
          Já tem uma conta? <Link href={loginHref}>Entrar</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
