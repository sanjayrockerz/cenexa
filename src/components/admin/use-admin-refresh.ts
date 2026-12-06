"use client";

import { useEffect, useRef } from "react";

export function useAdminRefresh(refreshCurrentData: () => void | Promise<void>) {
  const callback = useRef(refreshCurrentData);
  useEffect(() => { callback.current = refreshCurrentData; }, [refreshCurrentData]);
  useEffect(() => {
    const listener = () => { void callback.current(); };
    window.addEventListener("cenexa:admin-refresh", listener);
    return () => window.removeEventListener("cenexa:admin-refresh", listener);
  }, []);
}
