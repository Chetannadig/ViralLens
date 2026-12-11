"use client";

import { useState, useEffect, useCallback } from "react";
import {
  listDocuments,
  createDocument,
  deleteDocument,
  renameDocument,
  type Doc,
} from "@/lib/api";

export function useDocuments() {
  const [docs, setDocs] = useState<Doc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const data = await listDocuments();
      setDocs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(
    async (title: string) => {
      const doc = await createDocument(title);
      await refresh();
      return doc;
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteDocument(id);
      await refresh();
    },
    [refresh],
  );

  const rename = useCallback(
    async (id: string, title: string) => {
      await renameDocument(id, title);
      await refresh();
    },
    [refresh],
  );

  return { docs, loading, error, refresh, create, remove, rename };
}
