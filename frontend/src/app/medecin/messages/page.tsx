"use client";

import { useState, useRef, useEffect } from "react";
import {
  Search, Send, User, Paperclip, X, FileText, Image as ImageIcon,
  MoreVertical, Pencil, Trash2, Check, Smile,
} from "lucide-react";
import Link from "next/link";
import Sidebar from "@/components/layout/Sidebar";
import NotificationPanel from "@/components/ui/NotificationPanel";
import messageService, { Contact, ChatMessage } from "@/services/message.service";
import { authService } from "@/services/auth.service";
import { formatHeure } from "@/lib/dateUtils";

const API_BASE = "";
const toAbsolute = (url?: string) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
};

const EMOJI_LIST = [
  "😀", "😂", "😊", "😍", "🥰", "😎", "🤔", "😴", "🥳", "😢",
  "😡", "🤩", "😷", "🤒", "👍", "👎", "❤️", "🔥", "✅", "⭐",
  "🎉", "💊", "🏥", "🩺", "📋", "💉", "🩻", "🧬", "💙", "🙏",
];

function EmojiPicker({ onSelect, onClose }: { onSelect: (e: string) => void; onClose: () => void }) {
  return (
    <div className="absolute bottom-14 left-8 z-50 bg-white rounded-2xl shadow-xl border border-slate-100 p-3 w-64">
      <div className="grid grid-cols-10 gap-1">
        {EMOJI_LIST.map((emoji) => (
          <button key={emoji} onClick={() => { onSelect(emoji); onClose(); }}
            className="text-lg hover:bg-slate-100 rounded-lg p-0.5 transition-colors">
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function MessagesPage() {
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentUserSpecialite, setCurrentUserSpecialite] = useState<string>("");
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [recentContacts, setRecentContacts] = useState<{ contact: Contact; lastMessage: ChatMessage }[]>([]);
  const [suggestions, setSuggestions] = useState<Contact[]>([]);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [search, setSearch] = useState("");
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [replacingMessageId, setReplacingMessageId] = useState<string | null>(null);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [wsStatus, setWsStatus] = useState<"connecting" | "open" | "closed">("closed");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const currentUserIdRef = useRef<string>("");
  const isUnmountedRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connectWebSocket = (userId: string) => {
    if (isUnmountedRef.current) return;
    if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) wsRef.current.close();
    const token = localStorage.getItem("auth_token") || "";
    const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000"}/api/v1/messages/ws/${userId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;
    setWsStatus("connecting");
    ws.onopen = () => setWsStatus("open");
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.error) return;
      if (data.type && data.type !== "message") return;
      const msg: ChatMessage = data;
      if (msg.sender_id === currentUserIdRef.current) {
        setMessages((prev) => {
          if (prev.find((m) => m.id === msg.id)) return prev;
          const lastOptimistic = [...prev].reverse().find(
            (m) => m.id.startsWith("temp-") && m.content === msg.content
          );
          if (lastOptimistic) return prev.map((m) => (m.id === lastOptimistic.id ? msg : m));
          return [...prev, msg];
        });
        setRecentContacts((prev) => {
          const existing = prev.find((r) => r?.contact?.id === msg.recipient_id);
          if (existing) return [{ ...existing, lastMessage: msg }, ...prev.filter((r) => r?.contact?.id !== msg.recipient_id)];
          return prev;
        });
        return;
      }
      setActiveContact((current) => {
        if (current && (msg.sender_id === current.id || msg.recipient_id === current.id)) {
          setMessages((prev) => {
            if (prev.find((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        } else {
          setUnreadCounts((prev) => ({ ...prev, [msg.sender_id]: (prev[msg.sender_id] || 0) + 1 }));
        }
        return current;
      });
      setRecentContacts((prev) => {
        const existing = prev.find((r) => r?.contact?.id === msg.sender_id);
        if (existing) return [{ ...existing, lastMessage: msg }, ...prev.filter((r) => r?.contact?.id !== msg.sender_id)];
        return prev;
      });
    };
    ws.onerror = () => setWsStatus("closed");
    ws.onclose = () => {
      setWsStatus("closed");
      if (!isUnmountedRef.current) {
        reconnectTimerRef.current = setTimeout(() => {
          const uid = currentUserIdRef.current;
          if (uid && !isUnmountedRef.current) connectWebSocket(uid);
        }, 3000);
      }
    };
  };

  useEffect(() => {
    isUnmountedRef.current = false;
    const init = async () => {
      const user = authService.getCurrentUser();
      if (!user) return;
      const userId = user.user_id;
      setCurrentUserId(userId);
      currentUserIdRef.current = userId;

      const [allContacts, rawRecentConvs] = await Promise.all([
        messageService.getContacts(userId),
        messageService.getRecentConversations(userId),
      ]);

      // ✅ Filtrer les contacts sans id (utilisateurs supprimés ou corrompus)
      const validContacts = (allContacts as Contact[]).filter((c) => c.id != null && c.id !== "None");

      const rawConvs = rawRecentConvs as { items?: unknown[]; conversations?: unknown[] } | unknown[];
      const recentConvs: { contact: Contact; lastMessage: ChatMessage }[] =
        Array.isArray(rawConvs)
          ? (rawConvs as { contact: Contact; lastMessage: ChatMessage }[])
          : ((rawConvs as { items?: unknown[] }).items as { contact: Contact; lastMessage: ChatMessage }[])
          || ((rawConvs as { conversations?: unknown[] }).conversations as { contact: Contact; lastMessage: ChatMessage }[])
          || [];

      // ✅ Filtrer les conversations récentes sans id valide
      const validRecentConvs = recentConvs.filter(
        (r) => r?.contact?.id != null && r?.contact?.id !== "None"
      );
      const recentIds = new Set(validRecentConvs.map((r) => r.contact.id));

      const docteurInfo = validContacts.find((c) => c.id === userId);
      setCurrentUserSpecialite(docteurInfo?.specialite || "");

      // ✅ Suggestions filtrées sur validContacts
      const suggestionList = validContacts.filter(
        (c) => c.id && c.id !== userId && !recentIds.has(c.id)
      );
      suggestionList.sort((a, b) => {
        const aMatch = a.specialite === docteurInfo?.specialite ? -1 : 0;
        const bMatch = b.specialite === docteurInfo?.specialite ? -1 : 0;
        return aMatch - bMatch;
      });

      setContacts(validContacts);
      setRecentContacts(validRecentConvs);
      setSuggestions(suggestionList);

      // ✅ Check online sur validContacts uniquement
      const onlineMap: Record<string, boolean> = {};
      await Promise.all(
        validContacts
          .filter((c) => c.id && c.id !== userId)
          .map(async (c) => {
            try { onlineMap[c.id] = await messageService.checkOnline(c.id); }
            catch { onlineMap[c.id] = false; }
          })
      );
      setOnlineUsers(onlineMap);
      setLoading(false);
      connectWebSocket(userId);
    };
    init();
    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const filteredRecent = recentContacts
    .filter((r) => r?.contact?.id != null && r?.contact?.id !== "None")
    .filter((r) => `${r.contact.prenom ?? ""} ${r.contact.nom ?? ""}`.toLowerCase().includes(search.toLowerCase()));

  const filteredSuggestions = suggestions
    .filter((c) => c.id != null && c.id !== "None")
    .filter((c) => `${c.prenom} ${c.nom}`.toLowerCase().includes(search.toLowerCase()));

  const openConversation = async (contact: Contact) => {
    setActiveContact(contact);
    setAttachedFile(null);
    setMenuOpenId(null);
    setEditingId(null);
    setReplacingMessageId(null);
    setShowEmoji(false);
    try {
      const history = await messageService.getHistorique(currentUserId, contact.id);
      setMessages(Array.isArray(history) ? history : []);
    } catch (err) {
      console.error("Erreur chargement historique:", err);
      setMessages([]);
    }
    try { await messageService.markAsSeen(currentUserId, contact.id); } catch { }
    setUnreadCounts((prev) => ({ ...prev, [contact.id]: 0 }));
    setSuggestions((prev) => prev.filter((c) => c.id !== contact.id));
  };

  const updateRecentContact = (contact: Contact, msg: ChatMessage) => {
    setRecentContacts((prev) => {
      const existing = prev.find((r) => r?.contact?.id === contact.id);
      if (existing) return [{ contact, lastMessage: msg }, ...prev.filter((r) => r?.contact?.id !== contact.id)];
      return [{ contact, lastMessage: msg }, ...prev];
    });
  };

  const sendMessage = async () => {
    if ((!newMessage.trim() && !attachedFile) || !activeContact) return;
    setShowEmoji(false);
    if (attachedFile) {
      try {
        if (replacingMessageId) {
          const originalMsg = messages.find((m) => m.id === replacingMessageId);
          await messageService.deleteMessage(replacingMessageId, currentUserId);
          const newMsg = await messageService.envoyerFichier(currentUserId, activeContact.id, attachedFile);
          setMessages((prev) => prev.map((m) =>
            m.id === replacingMessageId ? { ...newMsg, timestamp: originalMsg?.timestamp ?? newMsg.timestamp } : m
          ));
          setReplacingMessageId(null);
        } else {
          const newMsg = await messageService.envoyerFichier(currentUserId, activeContact.id, attachedFile);
          setMessages((prev) => [...prev, newMsg]);
          updateRecentContact(activeContact, newMsg);
        }
        setAttachedFile(null);
      } catch (err) { console.error("Erreur envoi fichier:", err); }
    }
    if (newMessage.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      const optimisticMsg: ChatMessage = {
        id: `temp-${crypto.randomUUID()}`,
        sender_id: currentUserId,
        recipient_id: activeContact.id,
        content: newMessage.trim(),
        timestamp: new Date().toISOString(),
        seen: false,
        edited: false,
        fichier_url: null,
        fichier_nom: null,
      };
      setMessages((prev) => [...prev, optimisticMsg]);
      updateRecentContact(activeContact, optimisticMsg);
      wsRef.current.send(JSON.stringify({ recipient_id: activeContact.id, content: newMessage.trim() }));
      setNewMessage("");
    }
  };

  const startEdit = (msg: ChatMessage) => {
    if (msg.fichier_url) {
      setReplacingMessageId(msg.id);
      setMenuOpenId(null);
      fileInputRef.current?.click();
      return;
    }
    setEditingId(msg.id);
    setEditContent(msg.content);
    setMenuOpenId(null);
  };

  const confirmEdit = async (msgId: string) => {
    if (!editContent.trim()) return;
    try {
      const updated = await messageService.editMessage(msgId, editContent.trim(), currentUserId);
      setMessages((prev) => prev.map((m) => m.id === msgId ? { ...m, content: updated.content, edited: true } : m));
      setEditingId(null);
    } catch (err) { console.error("Erreur édition:", err); }
  };

  const deleteMessage = async (msgId: string) => {
    try {
      await messageService.deleteMessage(msgId, currentUserId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      setMenuOpenId(null);
    } catch (err) { console.error("Erreur suppression:", err); }
  };

  const isImageUrl = (url: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(url);
  const isImage = (type: string) => type?.startsWith("image/");

  const ContactAvatar = ({
    contact, size = "sm", active = false,
  }: { contact: Contact; size?: "sm" | "md"; active?: boolean }) => {
    const dim = size === "md" ? "w-10 h-10" : "w-9 h-9";
    const avatarUrl = toAbsolute(contact.avatar_url);
    return avatarUrl ? (
      <img src={avatarUrl} alt={`${contact.prenom} ${contact.nom}`}
        className={`${dim} rounded-full object-cover border border-slate-200`}
        onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
    ) : (
      <div className={`${dim} rounded-full flex items-center justify-center
        ${active ? "bg-navin-primary" : size === "md" ? "bg-navin-primary" : "bg-navin-light border border-slate-200"}`}>
        {size === "md"
          ? <User size={16} className="text-white" />
          : <User size={14} className={active ? "text-white" : "text-navin-primary"} />}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="ml-60 flex-1 flex items-center justify-center">
          <div className="text-slate-400 text-sm animate-pulse">Chargement des messages...</div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <input ref={fileInputRef} type="file" className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) { setAttachedFile(file); e.target.value = ""; }
        }} />

      <main className="ml-60 flex-1 p-6">
        <div className="flex justify-end mb-4"><NotificationPanel /></div>

        <div className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-navin-dark">Messages</h1>
            <p className="text-slate-500 text-sm mt-0.5">
              {Object.values(unreadCounts).reduce((a, b) => a + b, 0) > 0
                ? `${Object.values(unreadCounts).reduce((a, b) => a + b, 0)} message(s) non lu(s)`
                : "Tous les messages sont lus"}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className={`w-2 h-2 rounded-full ${wsStatus === "open" ? "bg-green-400 animate-pulse"
                : wsStatus === "connecting" ? "bg-yellow-400 animate-pulse"
                  : "bg-red-400"}`} />
            {wsStatus === "open" ? "Connecté" : wsStatus === "connecting" ? "Connexion..." : "Déconnecté"}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex shadow-sm"
          style={{ height: "calc(100vh - 200px)" }}>

          {/* ── Colonne gauche ── */}
          <div className="w-72 border-r border-slate-100 flex flex-col flex-shrink-0">
            <div className="p-4 border-b border-slate-100">
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" placeholder="Rechercher..." value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="input-navin pl-9 text-sm w-full" />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filteredRecent.length > 0 && (
                <div>
                  <p className="px-4 pt-3 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Conversations
                  </p>
                  {filteredRecent.map(({ contact, lastMessage }) => {
                    const unread = unreadCounts[contact.id] || 0;
                    const isActive = activeContact?.id === contact.id;
                    const isOnline = onlineUsers[contact.id] ?? false;
                    return (
                      // ✅ key avec fallback email pour éviter key="None"
                      <div key={contact.id ?? `c-${contact.email}`}
                        onClick={() => openConversation(contact)}
                        className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-all border-b border-slate-50
                          ${isActive ? "bg-navin-light border-r-2 border-r-navin-primary" : "hover:bg-slate-50"}
                          ${unread > 0 ? "bg-blue-50/30" : ""}`}>
                        <div className="relative flex-shrink-0">
                          <ContactAvatar contact={contact} active={isActive} />
                          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white
                            ${isOnline ? "bg-green-400" : "bg-slate-300"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between">
                            <p className={`text-sm truncate ${unread > 0 ? "font-bold text-navin-dark" : "font-medium text-slate-700"}`}>
                              {contact.prenom} {contact.nom}
                            </p>
                            {unread > 0 && (
                              <span className="ml-1 min-w-[18px] h-[18px] rounded-full bg-navin-primary text-white text-[10px] flex items-center justify-center px-1">
                                {unread}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">
                            {lastMessage?.sender_id === currentUserId ? "Vous : " : ""}
                            {lastMessage?.content?.startsWith("[Fichier:") ? "📎 Fichier"
                              : (lastMessage?.content?.slice(0, 30) ?? "") + ((lastMessage?.content?.length ?? 0) > 30 ? "…" : "")}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredSuggestions.length > 0 && (
                <div>
                  <p className="px-4 pt-4 pb-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                    Suggestions
                    {currentUserSpecialite && (
                      <span className="text-[10px] normal-case font-normal text-slate-300">
                        — même spécialité en premier
                      </span>
                    )}
                  </p>
                  {filteredSuggestions.map((contact) => {
                    const isOnline = onlineUsers[contact.id] ?? false;
                    return (
                      // ✅ key avec fallback email
                      <div key={contact.id ?? `s-${contact.email}`}
                        onClick={() => openConversation(contact)}
                        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-all border-b border-slate-50">
                        <div className="relative flex-shrink-0">
                          <ContactAvatar contact={contact} />
                          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white
                            ${isOnline ? "bg-green-400" : "bg-slate-300"}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-slate-600 truncate">
                            {contact.prenom} {contact.nom}
                          </p>
                          <p className="text-xs text-slate-400 capitalize flex items-center gap-1">
                            {contact.specialite && contact.specialite === currentUserSpecialite && (
                              <span className="text-navin-primary font-medium">★</span>
                            )}
                            {contact.specialite || contact.role.toLowerCase()}
                          </p>
                        </div>
                        {isOnline && (
                          <span className="text-xs text-green-500 font-medium flex-shrink-0">En ligne</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredRecent.length === 0 && filteredSuggestions.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-slate-300">
                  <Search size={28} className="mb-2" />
                  <p className="text-sm">Aucun résultat</p>
                </div>
              )}
            </div>
          </div>

          {/* ── Zone chat ── */}
          <div className="flex-1 flex flex-col min-w-0">
            {!activeContact && (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-300">
                <div className="w-16 h-16 rounded-2xl bg-navin-light flex items-center justify-center mb-4">
                  <Send size={24} className="text-navin-primary" />
                </div>
                <p className="font-semibold text-slate-400">Sélectionnez une conversation</p>
                <p className="text-sm mt-1 text-slate-300">pour commencer à écrire</p>
              </div>
            )}

            {activeContact && (
              <>
                <div className="flex items-center gap-3 px-6 py-4 border-b border-slate-100 bg-white flex-shrink-0">
                  <Link href={activeContact.role === "DOCTEUR"
                    ? `/medecin/profil/${activeContact.id}`
                    : `/medecin/profil/assistant/${activeContact.id}`}
                    className="relative flex-shrink-0">
                    <ContactAvatar contact={activeContact} size="md" active />
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white
                      ${onlineUsers[activeContact.id] ? "bg-green-400" : "bg-slate-300"}`} />
                  </Link>
                  <div className="flex-1">
                    <Link href={activeContact.role === "DOCTEUR"
                      ? `/medecin/profil/${activeContact.id}`
                      : `/medecin/profil/assistant/${activeContact.id}`}>
                      <p className="font-bold text-navin-dark text-sm hover:text-navin-primary hover:underline transition-colors cursor-pointer">
                        {activeContact.prenom} {activeContact.nom}
                      </p>
                    </Link>
                    <p className="text-xs flex items-center gap-1">
                      <span className={`w-1.5 h-1.5 rounded-full ${onlineUsers[activeContact.id] ? "bg-green-400" : "bg-slate-300"}`} />
                      <span className={onlineUsers[activeContact.id] ? "text-green-500" : "text-slate-400"}>
                        {onlineUsers[activeContact.id] ? "En ligne" : "Hors ligne"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 bg-slate-50/50"
                  onClick={() => { setMenuOpenId(null); setShowEmoji(false); }}>
                  {messages.map((msg) => {
                    const isMe = msg.sender_id === currentUserId;
                    const isEditing = editingId === msg.id;
                    const menuOpen = menuOpenId === msg.id;
                    const isTemp = msg.id.startsWith("temp-");
                    return (
                      <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"} group`}>
                        <div className="relative max-w-[65%]">
                          {isMe && !isEditing && !isTemp && (
                            <button onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpen ? null : msg.id); }}
                              className="absolute -left-7 top-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-slate-200">
                              <MoreVertical size={14} className="text-slate-400" />
                            </button>
                          )}
                          {menuOpen && (
                            <div onClick={(e) => e.stopPropagation()}
                              className="absolute -left-32 top-0 z-50 bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden w-28">
                              <button onClick={() => startEdit(msg)}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50 transition-colors">
                                <Pencil size={13} className="text-navin-primary" /> Modifier
                              </button>
                              <button onClick={() => deleteMessage(msg.id)}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors">
                                <Trash2 size={13} /> Supprimer
                              </button>
                            </div>
                          )}
                          <div className={`px-4 py-2.5 rounded-2xl text-sm shadow-sm
                            ${isMe ? "bg-navin-primary text-white rounded-br-sm" : "bg-white text-navin-dark rounded-bl-sm border border-slate-100"}
                            ${isTemp ? "opacity-70" : ""}`}>
                            {msg.fichier_url && (
                              <a href={msg.fichier_url} target="_blank" rel="noopener noreferrer"
                                className={`flex items-center gap-2 mb-2 px-3 py-2 rounded-xl hover:opacity-80 transition-opacity
                                  ${isMe ? "bg-white/20" : "bg-slate-100"}`}>
                                {isImageUrl(msg.fichier_url)
                                  ? <ImageIcon size={14} className={isMe ? "text-white" : "text-navin-primary"} />
                                  : <FileText size={14} className={isMe ? "text-white" : "text-navin-primary"} />}
                                <span className={`text-xs truncate max-w-[140px] font-medium ${isMe ? "text-white/90" : "text-slate-600"}`}>
                                  {msg.fichier_nom || "Fichier"}
                                </span>
                              </a>
                            )}
                            {isEditing ? (
                              <div className="flex items-center gap-2">
                                <input autoFocus value={editContent}
                                  onChange={(e) => setEditContent(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") confirmEdit(msg.id);
                                    if (e.key === "Escape") setEditingId(null);
                                  }}
                                  className="flex-1 bg-white/20 rounded-lg px-2 py-1 text-sm text-white placeholder-white/50 focus:outline-none border border-white/30"
                                />
                                <button onClick={() => confirmEdit(msg.id)}
                                  className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors">
                                  <Check size={12} className="text-white" />
                                </button>
                                <button onClick={() => setEditingId(null)}
                                  className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors">
                                  <X size={12} className="text-white" />
                                </button>
                              </div>
                            ) : (
                              msg.content && !msg.content.startsWith("[Fichier:") && (
                                <div>
                                  {msg.content.split('\n').map((line, i) => {
                                    const urlRegex = /(https?:\/\/[^\s]+)/g;
                                    const parts = line.split(urlRegex);
                                    return (
                                      <span key={i} className="block">
                                        {parts.map((part, j) =>
                                          urlRegex.test(part) ? (
                                            <a key={j} href={part} target="_blank" rel="noopener noreferrer"
                                              className={`underline ${isMe ? "text-white/90" : "text-navin-primary"} hover:opacity-80`}>
                                              {part}
                                            </a>
                                          ) : <span key={j}>{part}</span>
                                        )}
                                      </span>
                                    );
                                  })}
                                  {msg.edited && (
                                    <span className={`text-[10px] ml-1 ${isMe ? "text-white/40" : "text-slate-300"}`}>
                                      (modifié)
                                    </span>
                                  )}
                                </div>
                              )
                            )}
                            {!isEditing && (
                              <div className="flex items-center justify-end gap-1 mt-1">
                                <p className={`text-xs ${isMe ? "text-white/60" : "text-slate-400"}`}>
                                  {formatHeure(msg.timestamp)}
                                </p>
                                {isMe && (
                                  <span className={`text-xs ${msg.seen ? "text-white/80" : "text-white/40"}`}>
                                    {isTemp ? "⏳" : msg.seen ? "✓✓" : "✓"}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {attachedFile && (
                  <div className="px-6 py-2 border-t border-slate-100 bg-white flex-shrink-0">
                    <div className="flex items-center gap-2 bg-navin-light px-3 py-2 rounded-xl w-fit">
                      {isImage(attachedFile.type)
                        ? <ImageIcon size={14} className="text-navin-primary" />
                        : <FileText size={14} className="text-navin-primary" />}
                      <span className="text-xs font-medium text-navin-dark truncate max-w-[200px]">
                        {replacingMessageId ? "Remplacer par : " : ""}{attachedFile.name}
                      </span>
                      <button onClick={() => { setAttachedFile(null); setReplacingMessageId(null); }}
                        className="ml-1 text-slate-400 hover:text-red-500 transition-colors">
                        <X size={12} />
                      </button>
                    </div>
                  </div>
                )}

                <div className="px-6 py-4 border-t border-slate-100 bg-white flex-shrink-0 relative">
                  {showEmoji && (
                    <EmojiPicker
                      onSelect={(emoji) => setNewMessage((prev) => prev + emoji)}
                      onClose={() => setShowEmoji(false)}
                    />
                  )}
                  <div className="flex items-center gap-3 bg-slate-50 rounded-xl border border-slate-200 px-4 py-2.5">
                    <button type="button" onClick={() => fileInputRef.current?.click()}
                      className="text-slate-400 hover:text-navin-primary transition-colors flex-shrink-0">
                      <Paperclip size={16} />
                    </button>
                    <button type="button"
                      onClick={(e) => { e.stopPropagation(); setShowEmoji(!showEmoji); }}
                      className={`transition-colors flex-shrink-0 ${showEmoji ? "text-navin-primary" : "text-slate-400 hover:text-navin-primary"}`}>
                      <Smile size={16} />
                    </button>
                    <input type="text" value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                      placeholder="Écrire un message..."
                      className="flex-1 bg-transparent text-sm text-navin-dark placeholder-slate-400 focus:outline-none"
                    />
                    <button onClick={sendMessage} disabled={!newMessage.trim() && !attachedFile}
                      className="w-8 h-8 rounded-lg bg-navin-primary flex items-center justify-center hover:bg-navin-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0">
                      <Send size={14} className="text-white" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}