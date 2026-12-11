"use client";

import { useState, useEffect, useCallback } from "react";
import {
  listConversations,
  createConversation,
  deleteConversation,
  getMessages,
  sendMessage,
  type Conversation,
  type Message,
} from "@/lib/api";

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await listConversations();
      setConversations(data);
    } catch {
      // silent — conversations are secondary
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = useCallback(
    async (scope?: string[]) => {
      const conv = await createConversation(scope);
      await refresh();
      return conv;
    },
    [refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteConversation(id);
      await refresh();
    },
    [refresh],
  );

  return { conversations, loading, refresh, create, remove };
}

export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const refresh = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    setLoading(true);
    try {
      const data = await getMessages(conversationId);
      setMessages(data);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const send = useCallback(
    async (content: string) => {
      if (!conversationId) return;
      setSending(true);
      try {
        const { userMessage, assistantMessage } = await sendMessage(
          conversationId,
          content,
        );
        setMessages((prev) => [...prev, userMessage, assistantMessage]);
      } finally {
        setSending(false);
      }
    },
    [conversationId],
  );

  const updateMessages = useCallback((msgs: Message[]) => {
    setMessages(msgs);
  }, []);

  return { messages, loading, sending, send, refresh, updateMessages, setSending };
}
