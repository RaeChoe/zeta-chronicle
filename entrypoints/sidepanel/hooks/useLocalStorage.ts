import { useCallback, useEffect, useRef, useState } from "react";

import type { Dispatch, SetStateAction } from "react";

import { getStorage, setStorage } from "../../../utils/storage";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValueState] = useState<T>(initialValue);

  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);

  const [storageError, setStorageError] = useState("");

  const initialValueRef = useRef(initialValue);

  const valueRef = useRef(initialValue);

  const readyKeyRef = useRef<string | null>(null);

  const generationRef = useRef(0);

  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  // 초기 조회는 저장 요청을 발생시키지 않음
  useEffect(() => {
    const generation = ++generationRef.current;

    readyKeyRef.current = null;

    setLoadedKey(null);
    setLoadFailed(false);
    setStorageError("");

    const load = async () => {
      try {
        // 이전에 예약된 저장이 있으면 완료 후 조회
        await writeQueueRef.current;

        const stored = await getStorage<T>(key, initialValueRef.current);

        if (generationRef.current !== generation) {
          return;
        }

        valueRef.current = stored;
        setValueState(stored);

        readyKeyRef.current = key;
      } catch {
        if (generationRef.current !== generation) {
          return;
        }

        setLoadFailed(true);

        setStorageError("저장된 데이터를 불러오지 못했습니다.");
      } finally {
        if (generationRef.current === generation) {
          setLoadedKey(key);
        }
      }
    };

    void load();

    return () => {
      generationRef.current++;
      readyKeyRef.current = null;
    };
  }, [key]);

  // 호출 즉시 최신 값을 계산하고 저장 큐에 등록
  const setValue: Dispatch<SetStateAction<T>> = useCallback(
    next => {
      if (readyKeyRef.current !== key) {
        return;
      }

      const previous = valueRef.current;

      const resolved = typeof next === "function" ? (next as (previous: T) => T)(previous) : next;

      // 동일한 값이라면 저장하지 않음
      if (Object.is(previous, resolved)) {
        return;
      }

      valueRef.current = resolved;
      setValueState(resolved);

      const generation = generationRef.current;

      writeQueueRef.current = writeQueueRef.current.then(async () => {
        try {
          await setStorage(key, resolved);

          if (generationRef.current === generation) {
            setStorageError("");
          }
        } catch {
          if (generationRef.current === generation) {
            setStorageError("데이터를 저장하지 못했습니다. 저장 공간을 확인해 주세요.");
          }
        }
      });
    },
    [key],
  );

  // 외부 저장이 성공한 값을 화면에만 반영
  // 해당 키에 setValue로 예약한 쓰기가
  // 없는 경우에만 사용
  const replaceStoredValue = useCallback(
    (stored: T) => {
      if (readyKeyRef.current !== key) {
        return;
      }

      valueRef.current = stored;
      setValueState(stored);

      setStorageError("");
    },
    [key],
  );

  return {
    value,
    setValue,
    replaceStoredValue,

    isLoaded: loadedKey === key,
    loadFailed,
    storageError,
  };
}
