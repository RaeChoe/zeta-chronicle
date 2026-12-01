import { useEffect, useRef, useState } from "react";

import type { Dispatch, SetStateAction } from "react";

import { getStorage, setStorage } from "../../../utils/storage";

export function useLocalStorage<T>(key: string, initialValue: T) {
  const [value, setValue] = useState<T>(initialValue);

  const [isLoaded, setIsLoaded] = useState(false);

  const [loadFailed, setLoadFailed] = useState(false);

  const [storageError, setStorageError] = useState("");

  const initialValueRef = useRef(initialValue);

  // 저장 요청 순서 관리
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());

  // 최초 저장 데이터 불러오기
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const storedValue = await getStorage<T>(key, initialValueRef.current);

        if (!cancelled) {
          setValue(storedValue);
        }
      } catch {
        if (!cancelled) {
          setLoadFailed(true);
          setStorageError("저장된 데이터를 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setIsLoaded(true);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [key]);

  // 값이 변경되면 Chrome Storage에 저장
  useEffect(() => {
    if (!isLoaded || loadFailed) return;

    let cancelled = false;

    writeQueueRef.current = writeQueueRef.current
      .catch(() => {})
      .then(async () => {
        await setStorage(key, value);
      })
      .then(() => {
        if (!cancelled) {
          setStorageError("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStorageError("데이터를 저장하지 못했습니다. 저장 공간을 확인해 주세요.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [key, value, isLoaded, loadFailed]);

  const updateValue: Dispatch<SetStateAction<T>> = nextValue => {
    if (!isLoaded || loadFailed) return;

    setValue(nextValue);
  };

  return {
    value,
    setValue: updateValue,
    isLoaded,
    loadFailed,
    storageError,
  };
}
