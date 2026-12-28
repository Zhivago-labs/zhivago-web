"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import styles from "./LocationCombobox.module.css";

const normalize = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Campo de texto livre com sugestões (padrão combobox da WAI-ARIA).
 * O texto continua no próprio input, então o formulário lê `name` como em qualquer campo.
 * O pai precisa ter `position: relative`: a lista se alinha a ele.
 */
export function LocationCombobox({ id, name, label, placeholder, suggestions }: {
  id: string;
  name: string;
  label: string;
  placeholder?: string;
  suggestions: string[];
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(-1);
  const [maxHeight, setMaxHeight] = useState(280);

  const options = useMemo(() => {
    const term = normalize(text);
    return term ? suggestions.filter((item) => normalize(item).includes(term)) : suggestions;
  }, [suggestions, text]);
  const expanded = open && options.length > 0;

  useEffect(() => {
    if (expanded && active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, expanded]);

  const show = (index = -1) => {
    const input = inputRef.current;
    if (!input) return;
    // A lista fica sempre abaixo do campo; só a altura se ajusta ao espaço da tela.
    const space = window.innerHeight - input.getBoundingClientRect().bottom - 28;
    setMaxHeight(Math.min(280, Math.max(148, space)));
    setText(input.value);
    setActive(index);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (value: string) => {
    if (inputRef.current) inputRef.current.value = value;
    setText(value);
    close();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (options.length === 0) return;
      event.preventDefault();
      const last = options.length - 1;
      if (!expanded) show(event.key === "ArrowDown" ? 0 : last);
      else if (event.key === "ArrowDown") setActive(active >= last ? 0 : active + 1);
      else setActive(active <= 0 ? last : active - 1);
    } else if (event.key === "Enter" && expanded && active >= 0) {
      // Com uma sugestão marcada, Enter escolhe; sem nenhuma, envia a busca.
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      close();
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={() => show()}
        onClick={() => { if (!expanded) show(); }}
        onKeyDown={handleKeyDown}
        onBlur={close}
      />
      {expanded && (
        // preventDefault no mousedown mantém o foco no campo ao clicar ou rolar a lista.
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={`Sugestões de ${label.toLowerCase()}`}
          className={styles.list}
          style={{ maxHeight }}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((item, index) => (
            <li
              key={item}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              className={styles.option}
              onMouseMove={() => { if (active !== index) setActive(index); }}
              onClick={() => choose(item)}
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
