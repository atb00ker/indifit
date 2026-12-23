import { useEffect, useState } from "react";

export type Load<T> = { data?: T; error?: string };

/** Loads once for each `key`. */
export function useLoad<T>(key: string, load: () => Promise<T>): Load<T> {
  const [state, setState] = useState<Load<T> & { key?: string }>({});
  // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the function
  useEffect(() => {
    let gone = false;
    load().then(
      (data) => gone || setState({ key, data }),
      (error: Error) => gone || setState({ key, error: error.message })
    );
    return () => {
      gone = true;
    };
  }, [key]);
  return state.key === key ? state : {};
}
