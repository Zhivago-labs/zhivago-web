"use client";

import { useState } from "react";
import Link from "next/link";
import { getPublicApiUrl } from "@/lib/public-api";
import { isValidEmail } from "@/lib/auth-validation";
import shared from "@/components/landing/shared.module.css";
import { AuthLayout } from "./AuthLayout";
import { FormAlert, NewPasswordFields, SubmitButton, TextField, newPasswordErrors, useAuthForm } from "./AuthFields";
import styles from "./AuthForm.module.css";

export function ResetPasswordForm({ initialEmail }: { initialEmail?: string }) {
  const [success, setSuccess] = useState(false);

  const { errors, setErrors, alert, setAlert, pending, formProps } = useAuthForm({
    validate: (data) => ({
      ...(!isValidEmail(String(data.get("email"))) ? { email: "Digite um e-mail válido, como nome@email.com." } : {}),
      ...(!/^\d{6}$/.test(String(data.get("token"))) ? { token: "Digite os 6 números do código." } : {}),
      ...newPasswordErrors(data, "newPassword"),
    }),
    submit: async (data) => {
      try {
        const res = await fetch(`${getPublicApiUrl()}/auth/reset-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: String(data.get("email")).trim().toLowerCase(),
            token: data.get("token"),
            newPassword: data.get("newPassword"),
          }),
        });
        if (res.ok) setSuccess(true);
        // A API dá a mesma resposta para código errado, vencido ou já usado.
        else if (res.status === 400) setErrors({ token: <>Código incorreto, vencido ou já usado. <Link href="/esqueci-senha">Pedir outro código</Link></> });
        else if (res.status === 429) setAlert("Muitas tentativas. Por segurança, aguarde 1 hora antes de pedir outro código.");
        else setAlert("Não foi possível redefinir a senha. Tente novamente.");
      } catch {
        setAlert("Não foi possível conectar ao servidor. Tente novamente.");
      }
    },
  });

  if (success) {
    return (
      <AuthLayout title="Senha redefinida">
        <div className={styles.done}>
          <p role="status">Pronto. Entre com a sua nova senha. Por segurança, as sessões abertas em outros aparelhos foram encerradas.</p>
          <Link href="/login" className={shared.btnPink}>Ir para o login</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Crie uma nova senha" subtitle="Digite o código de 6 dígitos que enviamos para o seu e-mail.">
      <form {...formProps} className={styles.form}>
        <TextField name="email" label="E-mail" type="email" inputMode="email" autoComplete="email" defaultValue={initialEmail} error={errors.email} />
        <TextField
          name="token"
          label="Código de 6 dígitos"
          inputMode="numeric"
          autoComplete="one-time-code"
          className={styles.codeInput}
          // Só dígitos: colar "123 456" ou "123-456" do e-mail vira "123456".
          onChange={(event) => { event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6); }}
          error={errors.token}
        />
        <NewPasswordFields name="newPassword" label="Nova senha" errors={errors} />
        <FormAlert>{alert}</FormAlert>
        <SubmitButton pending={pending} busyLabel="Salvando…">Salvar nova senha</SubmitButton>
        <p className={styles.switch}><Link href="/login">Voltar para o login</Link></p>
      </form>
    </AuthLayout>
  );
}
