import { useCallback, useReducer } from "react";

type State<T> = { past: T[]; present: T; future: T[]; at: number };
type Action<T> =
  | { type: "edit"; change: (current: T) => T; at: number; step: boolean }
  | { type: "replace"; value: T; keepStep: boolean }
  | { type: "undo" }
  | { type: "redo" };

const LIMIT = 60;
/** Edições seguidas (digitar uma frase, arrastar um controle) contam como um passo só. */
const MERGE_MS = 900;

function reduce<T>(state: State<T>, action: Action<T>): State<T> {
  const push = (list: T[], value: T) => [...list, value].slice(-LIMIT);
  switch (action.type) {
    case "edit": {
      const present = action.change(state.present);
      if (present === state.present) return state;
      const merge = !action.step && action.at - state.at < MERGE_MS && state.past.length > 0;
      return { past: merge ? state.past : push(state.past, state.present), present, future: [], at: action.step ? 0 : action.at };
    }
    case "replace":
      return action.keepStep
        ? { past: push(state.past, state.present), present: action.value, future: [], at: 0 }
        : { ...state, present: action.value, at: 0 };
    case "undo": {
      const previous = state.past.at(-1);
      return previous === undefined ? state : { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future], at: 0 };
    }
    case "redo": {
      const [next, ...future] = state.future;
      return next === undefined ? state : { past: push(state.past, state.present), present: next, future, at: 0 };
    }
  }
}

/** Valor em edição com desfazer e refazer. */
export function useEditHistory<T>(initial: T) {
  const [state, dispatch] = useReducer(reduce<T>, { past: [], present: initial, future: [], at: 0 });
  return {
    value: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    /** `step`: ação que sempre vira um passo próprio (adicionar, remover, mover). */
    edit: useCallback((change: (current: T) => T, step = false) => dispatch({ type: "edit", change, at: Date.now(), step }), []),
    /** Troca o valor todo. `keepStep` permite desfazer a troca (ex.: versão restaurada). */
    replace: useCallback((value: T, keepStep: boolean) => dispatch({ type: "replace", value, keepStep }), []),
    undo: useCallback(() => dispatch({ type: "undo" }), []),
    redo: useCallback(() => dispatch({ type: "redo" }), []),
  };
}
