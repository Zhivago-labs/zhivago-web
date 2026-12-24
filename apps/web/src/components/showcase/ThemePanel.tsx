"use client";

import { RotateCcw } from "@/components/icons";
import { accentTextColor, contrastRatio, resolveTheme, type ShowcaseFont, type ShowcaseTemplate, type ShowcaseTheme, type ThemeColor, type ThemeLayout } from "@/lib/showcase-api";
import { FONTS } from "@/lib/showcase-theme";
import styles from "./ShowcaseEditor.module.css";

const COLORS: { key: ThemeColor; label: string; hint: string }[] = [
  { key: "primary", label: "Primária", hint: "Botões e seleção" },
  { key: "secondary", label: "Secundária", hint: "Detalhes" },
  { key: "background", label: "Fundo", hint: "Página toda" },
  { key: "text", label: "Texto", hint: "Títulos e textos" },
];
const LAYOUTS = [["grid", "Grade"], ["list", "Lista"], ["carousel", "Carrossel"]] as const;

function Choice<K extends keyof ThemeLayout>({ name, label, options, theme, onChange }: {
  name: K;
  label: string;
  options: readonly (readonly [ThemeLayout[K], string])[];
  theme: ShowcaseTheme;
  onChange: (patch: Partial<ShowcaseTheme>) => void;
}) {
  return (
    <fieldset className={styles.choice}>
      <legend>{label}</legend>
      <div className={styles.choiceOptions}>
        {options.map(([value, text]) => (
          <label key={value}>
            <input type="radio" name={`theme-${name}`} checked={theme[name] === value} onChange={() => onChange({ [name]: value } as Partial<ShowcaseTheme>)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Template, cores, fonte e layouts. Só mexe no visual: textos, imagens e blocos ficam como estão. */
export function ThemePanel({ theme, templates, onChange, error }: {
  theme: ShowcaseTheme;
  templates: ShowcaseTemplate[];
  onChange: (patch: Partial<ShowcaseTheme>) => void;
  error?: React.ReactNode;
}) {
  const colors = resolveTheme(theme, templates);
  const unreadable = contrastRatio(colors.background, colors.text) < 4.5;
  const customized = COLORS.some(({ key }) => theme[key] !== null);
  return <>
    <fieldset className={styles.field}>
      <legend>Modelo</legend>
      <div className={styles.templates}>
        {templates.map((template) => (
          <label key={template.key} className={styles.template}>
            <input type="radio" name="template" checked={theme.template === template.key}
              onChange={() => onChange({ template: template.key, primary: null, secondary: null, background: null, text: null, ...template.layout })} />
            <span className={styles.templateSample} style={{ background: template.colors.background, color: template.colors.text }} aria-hidden="true">
              <b className={FONTS[template.layout.font].className} style={{ fontFamily: FONTS[template.layout.font].heading }}>Aa</b>
              <i style={{ background: template.colors.primary }} /><i style={{ background: template.colors.secondary }} />
            </span>
            <strong>{template.name}</strong>
            <small>{template.description}</small>
          </label>
        ))}
      </div>
      <p className={styles.hint}>Trocar de modelo muda cores, fonte e layout. Textos, imagens, destaques e blocos são mantidos.</p>
    </fieldset>

    <fieldset className={styles.field}>
      <legend>Cores</legend>
      <div className={styles.colors}>
        {COLORS.map(({ key, label, hint }) => (
          <label key={key} className={styles.colorField}>
            <input type="color" className={styles.color} value={colors[key]} onChange={(event) => onChange({ [key]: event.target.value })} />
            <span><strong>{label}</strong><small>{hint}</small></span>
          </label>
        ))}
      </div>
      <div className={styles.inline}>
        <span className={styles.swatch} style={{ background: colors.primary, color: accentTextColor(colors.primary) }}>Botão de exemplo</span>
        {customized && <button type="button" className={styles.ghost} onClick={() => onChange({ primary: null, secondary: null, background: null, text: null })}><RotateCcw size={16} />Cores do modelo</button>}
      </div>
      {unreadable
        ? <p className={styles.fieldError} role="alert">O texto fica difícil de ler sobre esse fundo. Dá para salvar o rascunho, mas não para publicar assim.</p>
        : <p className={styles.hint}>O texto dos botões fica branco ou preto automaticamente, o que for mais legível.</p>}
      {!unreadable && error}
    </fieldset>

    <label className={styles.field}>
      <span className={styles.label}>Fonte</span>
      <select className={styles.input} value={theme.font} onChange={(event) => onChange({ font: event.target.value as ShowcaseFont })}>
        {Object.entries(FONTS).map(([key, font]) => <option key={key} value={key}>{font.label}</option>)}
      </select>
    </label>
    <Choice name="logoSize" label="Tamanho do logo" options={[["small", "Pequeno"], ["medium", "Médio"], ["large", "Grande"]]} theme={theme} onChange={onChange} />
    <Choice name="titleAlign" label="Alinhamento do título" options={[["left", "Esquerda"], ["center", "Centro"]]} theme={theme} onChange={onChange} />
    <Choice name="coverHeight" label="Altura da capa" options={[["low", "Baixa"], ["medium", "Média"], ["high", "Alta"]]} theme={theme} onChange={onChange} />
    <Choice name="featuredLayout" label="Layout dos destaques" options={LAYOUTS} theme={theme} onChange={onChange} />
    <Choice name="catalogLayout" label="Layout do catálogo" options={LAYOUTS} theme={theme} onChange={onChange} />
  </>;
}
