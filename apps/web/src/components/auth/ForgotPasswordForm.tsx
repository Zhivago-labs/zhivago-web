"use client";

import { useState } from "react";
import Link from "next/link";
import { getPublicApiUrl } from "@/lib/public-api";
import { isValidEmail } from "@/lib/auth-validation";
import shared from "@/components/landing/shared.module.css";
import { AuthLayout } from "./AuthLayout";
import { FormAlert, SubmitButton, TextField, useAuthForm } from "./AuthFields";
import styles from "./AuthForm.module.css";

export function ForgotPasswordForm() {
  const [sentTo, setSentTo] = useState<string | null>(null);

  const { errors, alert, setAlert, pending, formProps } = useAuthForm({
    validate: (data) => (!isValidEmail(String(data.get("email"))) ? { email: "Digite um e-mail válido, como nome@email.com." } : {}),
    submit: async (data) => {
      const email = String(data.get("email")).trim().toLowerCase();
      try {
        const res = await fetch(`${getPublicApiUrl()}/auth/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (res.ok) setSentTo(email);
        else setAlert(res.status === 429 ? "Muitos pedidos seguidos. Aguarde 15 minutos e tente de novo." : "Não foi possível enviar as instruções. Tente novamente.");
      } catch {
        setAlert("Não foi possível conectar ao servidor. Tente novamente.");
      }
    },
  });

  if (sentTo) {
    return (
      <AuthLayout title="Confira seu e-mail">
        {/* Mesma resposta exista ou não a conta: não revela quem é cadastrado. */}
        <div className={styles.done}>
          <p role="status">
            Se houver uma conta com <strong>{sentTo}</strong>, você receberá um código de 6 dígitos para criar uma nova senha.
          </p>
          <ul>
            <li>O código vale por 15 minutos.</li>
            <li>Não chegou? Veja também a caixa de spam.</li>
          </ul>
          <Link href={`/redefinir-senha?email=${encodeURIComponent(sentTo)}`} className={shared.btnPink}>Digitar o código</Link>
          <button type="button" className={`${shared.btnOutline} ${styles.secondary}`} onClick={() => setSentTo(null)}>Usar outro e-mail</button>
          <p className={styles.switch}><Link href="/login">Voltar para o login</Link></p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Recupere sua senha" subtitle="Informe o e-mail da sua conta. Enviaremos um código para você criar uma nova senha.">
      <form {...formProps} className={styles.form}>
        <TextField name="email" label="E-mail" type="email" inputMode="email" autoComplete="email" error={errors.email} />
        <FormAlert>{alert}</FormAlert>
        <SubmitButton pending={pending} busyLabel="Enviando…">Enviar instruções</SubmitButton>
        <p className={styles.switch}><Link href="/login">Voltar para o login</Link></p>
      </form>
    </AuthLayout>
  );
}
