import { useSearchParams } from "react-router-dom";

/** Filters of a list, kept in the address so that a link and the Back button bring them back. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, Number.parseInt(params.get("page") ?? "1", 10) - 1 || 0);

  /** Changes filters. An empty value removes one, and any change starts at the first page. */
  const change = (values: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next);
  };

  /** Sets one value and stays on the page of the list. */
  const choose = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  };

  return {
    choose,
    get: (name: string) => params.get(name) ?? "",
    page,
    change,
    goTo: (next: number) => {
      change({ page: next > 0 ? String(next + 1) : "" });
      window.scrollTo(0, 0);
    },
  };
}
