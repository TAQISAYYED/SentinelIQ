import { useEffect, useRef } from "react";

export default function usePolling(callback, intervalMs, deps = []) {
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!intervalMs || intervalMs <= 0) {
      return undefined;
    }

    const timer = setInterval(() => {
      callbackRef.current?.();
    }, intervalMs);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intervalMs, ...deps]);
}
