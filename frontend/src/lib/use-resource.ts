"use client";

import { useCallback, useEffect, useState } from "react";

import { ApiError } from "./api";

type State<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

/**
 * `loader` harus stabil (bungkus dengan `useCallback`) agar tidak memicu fetch ulang
 * setiap render. `reload()` menampilkan state loading lagi lalu mengambil data baru.
 */
export function useResource<T>(loader: () => Promise<T>) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: true });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;

    loader().then(
      (data) => {
        if (active) setState({ data, error: null, loading: false });
      },
      (error: unknown) => {
        if (!active) return;
        const message =
          error instanceof ApiError
            ? error.status === 403
              ? "Anda tidak punya akses ke data ini."
              : error.message
            : "Terjadi kesalahan tak terduga.";
        setState({ data: null, error: message, loading: false });
      },
    );

    return () => {
      active = false;
    };
  }, [loader, tick]);

  const reload = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: null }));
    setTick((value) => value + 1);
  }, []);

  return { ...state, reload };
}
