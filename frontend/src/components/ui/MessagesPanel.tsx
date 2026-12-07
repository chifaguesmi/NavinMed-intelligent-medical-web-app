"use client";

import { useState, useRef, useEffect } from "react";
import {
  MessageCircle, X, ArrowLeft, Send, Paperclip,
  FileText, Image, MoreVertical, Pencil, Trash2, Check,
} from "lucide-react";
import Link from "next/link";
import messageService, { ChatMessage, Contact } from "@/services/message.service";
import { authService } from "@/services/auth.service";
import { formatHeure, formatDate, formatDateHeure, formatRelativeTime, formatRendezVous } from "@/lib/dateUtils";
export default function MessagesPanel() {
  const [open, setOpen] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const [recentContacts, setRecentContacts] = useState<{ contact: Contact; lastMessage: ChatMessage }[]>([]);
  const [activeConv, setActiveConv] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [attachedFile, setAttachedFile] = useState<File | null>(null);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [replacingMessageId, setReplacingMessageId] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const currentUserIdRef = useRef<string>("");

  const totalUnread = Object.values(unreadCounts).reduce((a, b) => a + b, 0);

  // Lien "Voir tous les messages" selon le rôle connecté
  const messagesLink =
    currentUserRole.toUpperCase() === "ASSISTANT" ? "/assistant/messages" : "/medecin/messages";

  // Lien profil selon rôle du connecté ET rôle du contact
  const getProfilLink = (contact: Contact) => {
    if (currentUserRole.toUpperCase() === "ASSISTANT") {
      return contact.role.toUpperCase() === "DOCTEUR"
        ? `/assistant/profil/${contact.id}`
        : `/assistant/profil/assistant/${contact.id}`;
    }
    return contact.role.toUpperCase() === "DOCTEUR"
      ? `/medecin/profil/${contact.id}`
      : `/medecin/profil/assistant/${contact.id}`;
  };

  // ── Init ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const init = async () => {
      try {
        const user = authService.getCurrentUser();
        if (!user) return;

        setCurrentUserId(user.user_id);
        setCurrentUserRole(user.role || "docteur");
        currentUserIdRef.current = user.user_id;

        const [, rawRecentConvs] = await Promise.all([
          messageService.getContacts(user.user_id),
          messageService.getRecentConversations(user.user_id),
        ]);

        const rawConvs = rawRecentConvs as any;
        const recentConvs = Array.isArray(rawConvs)
          ? rawConvs
          : rawConvs?.items || rawConvs?.conversations || [];

        const validConvs = recentConvs.filter((r: any) => r?.contact?.id);
        setRecentContacts(validConvs);

        const unreadMap: Record<string, number> = {};
        validConvs.forEach(({ contact, lastMessage }: { contact: Contact; lastMessage: ChatMessage }) => {
          if (lastMessage && lastMessage.sender_id !== user.user_id && !lastMessage.seen) {
            unreadMap[contact.id] = (unreadMap[contact.id] || 0) + 1;
          }
        });
        setUnreadCounts(unreadMap);
        connectWebSocket(user.user_id);
      } catch (err) {
        console.error("MessagesPanel init error:", err);
      }
    };
    init();
    return () => wsRef.current?.close();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── WebSocket ─────────────────────────────────────────────────────────────
  const connectWebSocket = (userId: string) => {
    const token = localStorage.getItem("auth_token") || "";
    const wsUrl = `${process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000"}/api/v1/messages/ws/${userId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.error) return;
      if (data.type && data.type !== "message") return;
      const msg: ChatMessage = data;

      // Message envoyé par moi (confirmé serveur)
      if (msg.sender_id === currentUserIdRef.current) {
        setMessages((prev) => {
          if (prev.find((m) => m.id === msg.id)) return prev;
          const optimistic = [...prev].reverse().find(
            (m) => m.id.startsWith("temp-") && m.content === msg.content
          );
          if (optimistic) return prev.map((m) => (m.id === optimistic.id ? msg : m));
          return [...prev, msg];
        });
        setRecentContacts((prev) => {
          const existing = prev.find((r) => r?.contact?.id === msg.recipient_id);
          if (existing) return [{ ...existing, lastMessage: msg }, ...prev.filter((r) => r?.contact?.id !== msg.recipient_id)];
          return prev;
        });
        return;
      }

      // Message reçu
      setActiveConv((current) => {
        if (current && msg.sender_id === current.id) {
          setMessages((prev) => {
            if (prev.find((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        } else {
          setUnreadCounts((prev) => ({
            ...prev,
            [msg.sender_id]: (prev[msg.sender_id] || 0) + 1,
          }));
        }
        return current;
      });

      setRecentContacts((prev) => {
        const existing = prev.find((r) => r?.contact?.id === msg.sender_id);
        if (existing) {
          return [
            { ...existing, lastMessage: msg },
            ...prev.filter((r) => r?.contact?.id !== msg.sender_id),
          ];
        }
        return prev;
      });
    };

    ws.onerror = () => console.warn("WS error");
    ws.onclose = () => setTimeout(() => connectWebSocket(userId), 3000);
  };

  // ── Scroll ────────────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeConv]);

  // ── Click outside ─────────────────────────────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveConv(null);
        setMenuOpenId(null);
        setEditingId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Ouvrir conversation ───────────────────────────────────────────────────
  const openConversation = async (contact: Contact) => {
    setActiveConv(contact);
    setLoading(true);
    setMenuOpenId(null);
    setEditingId(null);
    setReplacingMessageId(null);
    setAttachedFile(null);
    try {
      const history = await messageService.getHistorique(currentUserIdRef.current, contact.id);
      setMessages(Array.isArray(history) ? history : []);
      await messageService.markAsSeen(currentUserIdRef.current, contact.id);
      setUnreadCounts((prev) => ({ ...prev, [contact.id]: 0 }));
    } catch (err) {
      console.error(err);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  };

  // ── Envoi ─────────────────────────────────────────────────────────────────
  const sendMessage = async () => {
    if ((!newMessage.trim() && !attachedFile) || !activeConv) return;

    if (attachedFile) {
      try {
        if (replacingMessageId) {
          const originalMsg = messages.find((m) => m.id === replacingMessageId);
          await messageService.deleteMessage(replacingMessageId, currentUserIdRef.current);
          const newMsg = await messageService.envoyerFichier(currentUserIdRef.current, activeConv.id, attachedFile);
          setMessages((prev) => prev.map((m) =>
            m.id === replacingMessageId
              ? { ...newMsg, timestamp: originalMsg?.timestamp ?? newMsg.timestamp }
              : m
          ));
          setReplacingMessageId(null);
        } else {
          const newMsg = await messageService.envoyerFichier(currentUserIdRef.current, activeConv.id, attachedFile);
          setMessages((prev) => [...prev, newMsg]);
        }
        setAttachedFile(null);
      } catch (err) {
        console.error(err);
      }
    }

    if (newMessage.trim() && wsRef.current?.readyState === WebSocket.OPEN) {
      const optimisticMsg: ChatMessage = {
        id: `temp-${crypto.randomUUID()}`,
        sender_id: currentUserIdRef.current,
        recipient_id: activeConv.id,
        content: newMessage.trim(),
        timestamp: new Date().toISOString(),
        seen: false,
        edited: false,
        fichier_url: null,
        fichier_nom: null,
      };
      setMessages((prev) => [...prev, optimisticMsg]);
      wsRef.current.send(JSON.stringify({ recipient_id: activeConv.id, content: newMessage.trim() }));
      setNewMessage("");
    }
  };

  // ── Édition ───────────────────────────────────────────────────────────────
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
      const updated = await messageService.editMessage(msgId, editContent.trim(), currentUserIdRef.current);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, content: updated.content, edited: true } : m))
      );
      setEditingId(null);
    } catch (err) {
      console.error(err);
    }
  };

  // ── Suppression ───────────────────────────────────────────────────────────
  const deleteMessage = async (msgId: string) => {
    try {
      await messageService.deleteMessage(msgId, currentUserIdRef.current);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      setMenuOpenId(null);
    } catch (err) {
      console.error(err);
    }
  };

  const isImage = (type: string) => type?.startsWith("image/");
  const isImageUrl = (url: string) => /\.(jpg|jpeg|png|gif|webp)$/i.test(url);

  // ── Rendu ─────────────────────────────────────────────────────────────────
  return (
    <div className="fixed bottom-6 right-6 z-50" ref={panelRef}>
      <input ref={fileInputRef} type="file" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { setAttachedFile(f); e.currentTarget.value = ""; }
        }} />

      {open && (
        <div className="absolute bottom-16 right-0 w-[400px] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden mb-2 flex flex-col"
          style={{ height: "520px" }}>

          {/* ── LISTE ── */}
          {!activeConv && (
            <>
              <div className="bg-gradient-to-r from-navin-dark to-navin-primary px-5 py-4 flex items-center justify-between flex-shrink-0">
                <div>
                  <h3 className="font-bold text-white text-base">Messages</h3>
                  <p className="text-white/60 text-xs mt-0.5">
                    {totalUnread > 0 ? `${totalUnread} non lu(s)` : "Tous lus"}
                  </p>
                </div>
                <button onClick={() => setOpen(false)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors">
                  <X size={16} className="text-white" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                {recentContacts.length === 0 && (
                  <div className="flex flex-col items-center justify-center h-full text-slate-300 text-sm">
                    <MessageCircle size={28} className="mb-2" />
                    Aucune conversation
                  </div>
                )}
                {recentContacts
                  .filter(({ contact, lastMessage }) => lastMessage != null && contact?.id != null && contact?.id !== "None")
                  .map(({ contact, lastMessage }) => {
                    const unread = unreadCounts[contact.id] || 0;
                    return (
                      <div key={contact.id ?? crypto.randomUUID()} onClick={() => openConversation(contact)}
                        className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-all border-b border-slate-50
                          hover:bg-slate-50 ${unread > 0 ? "bg-blue-50/30" : ""}`}>
                        <div className="relative flex-shrink-0">
                          {contact.avatar_url ? (
                            <img
                              src={contact.avatar_url}
                              alt={`${contact.prenom} ${contact.nom}`}
                              className="w-10 h-10 rounded-full object-cover border border-slate-200"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-navin-light flex items-center justify-center border border-slate-200">
                              <span className="text-navin-primary font-semibold text-sm">
                                {(contact.prenom?.[0] ?? "").toUpperCase()}{(contact.nom?.[0] ?? "").toUpperCase()}
                              </span>
                            </div>
                          )}
                          {unread > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-0.5">
                            <p className={`text-sm truncate ${unread > 0 ? "font-bold text-navin-dark" : "font-medium text-slate-700"}`}>
                              {contact.prenom} {contact.nom}
                            </p>
                            <span className="text-xs text-slate-400 flex-shrink-0 ml-2">
                              {formatHeure(lastMessage.timestamp)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <p className="text-xs text-slate-400 truncate">
                              {lastMessage?.sender_id === currentUserId ? "Vous : " : ""}
                              {lastMessage?.content?.startsWith("[Fichier:") ? "📎 Fichier" : lastMessage?.content?.slice(0, 35) || ""}
                            </p>
                            <span className="text-[10px] text-slate-300 ml-2 flex-shrink-0 capitalize">
                              {contact.role}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <div className="px-5 py-3 border-t border-slate-100 flex-shrink-0">
                <Link href={messagesLink}
                  className="text-xs text-navin-primary hover:underline font-medium w-full text-center block">
                  Voir tous les messages →
                </Link>
              </div>
            </>
          )}

          {/* ── CHAT ── */}
          {activeConv && (
            <>
              <div className="bg-gradient-to-r from-navin-dark to-navin-primary px-5 py-4 flex items-center gap-3 flex-shrink-0">
                <button
                  onClick={() => { setActiveConv(null); setMessages([]); setMenuOpenId(null); setEditingId(null); }}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors flex-shrink-0">
                  <ArrowLeft size={14} className="text-white" />
                </button>
                <Link href={getProfilLink(activeConv)}
                  className="w-8 h-8 rounded-full flex-shrink-0 hover:opacity-80 transition-opacity overflow-hidden">
                  {activeConv.avatar_url ? (
                    <img
                      src={activeConv.avatar_url}
                      alt={`${activeConv.prenom} ${activeConv.nom}`}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <div className="w-full h-full bg-white/20 flex items-center justify-center rounded-full">
                      <span className="text-white font-semibold text-xs">
                        {(activeConv.prenom?.[0] ?? "").toUpperCase()}{(activeConv.nom?.[0] ?? "").toUpperCase()}
                      </span>
                    </div>
                  )}
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={getProfilLink(activeConv)}>
                    <p className="font-bold text-white text-sm truncate hover:underline cursor-pointer">
                      {activeConv.prenom} {activeConv.nom}
                    </p>
                  </Link>
                  <p className="text-white/60 text-xs capitalize">{activeConv.role}</p>
                </div>
                <button onClick={() => { setOpen(false); setActiveConv(null); }}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors flex-shrink-0">
                  <X size={14} className="text-white" />
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-slate-50/50"
                onClick={() => setMenuOpenId(null)}>
                {loading && (
                  <div className="flex justify-center py-8">
                    <div className="text-slate-400 text-xs animate-pulse">Chargement...</div>
                  </div>
                )}
                {!loading && messages.map((msg) => {
                  const isMe = msg.sender_id === currentUserId;
                  const isTemp = msg.id.startsWith("temp-");
                  const isEditing = editingId === msg.id;
                  const menuOpen = menuOpenId === msg.id;

                  return (
                    <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"} group`}>
                      <div className="relative max-w-[80%]">
                        {isMe && !isEditing && !isTemp && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setMenuOpenId(menuOpen ? null : msg.id); }}
                            className="absolute -left-6 top-1.5 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-slate-200">
                            <MoreVertical size={12} className="text-slate-400" />
                          </button>
                        )}

                        {menuOpen && (
                          <div onClick={(e) => e.stopPropagation()}
                            className="absolute -left-28 top-0 z-50 bg-white rounded-xl shadow-lg border border-slate-100 overflow-hidden w-24">
                            <button onClick={() => startEdit(msg)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 transition-colors">
                              <Pencil size={11} className="text-navin-primary" /> Modifier
                            </button>
                            <button onClick={() => deleteMessage(msg.id)}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-500 hover:bg-red-50 transition-colors">
                              <Trash2 size={11} /> Supprimer
                            </button>
                          </div>
                        )}

                        <div className={`px-3.5 py-2.5 rounded-2xl text-sm shadow-sm
                          ${isMe ? "bg-navin-primary text-white rounded-br-sm" : "bg-white text-navin-dark rounded-bl-sm border border-slate-100"}
                          ${isTemp ? "opacity-70" : ""}`}>

                          {msg.fichier_url && (
                            <a href={msg.fichier_url} target="_blank" rel="noopener noreferrer"
                              className={`flex items-center gap-2 mb-1.5 px-2.5 py-1.5 rounded-lg ${isMe ? "bg-white/20" : "bg-slate-100"}`}>
                              {isImageUrl(msg.fichier_url)
                                ? <Image size={12} className={isMe ? "text-white" : "text-navin-primary"} />
                                : <FileText size={12} className={isMe ? "text-white" : "text-navin-primary"} />}
                              <span className={`text-xs truncate max-w-[120px] font-medium ${isMe ? "text-white/90" : "text-slate-600"}`}>
                                {msg.fichier_nom || "Fichier"}
                              </span>
                            </a>
                          )}

                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input autoFocus value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") confirmEdit(msg.id);
                                  if (e.key === "Escape") setEditingId(null);
                                }}
                                className="flex-1 bg-white/20 rounded-lg px-2 py-1 text-xs text-white placeholder-white/50 focus:outline-none border border-white/30 min-w-0"
                              />
                              <button onClick={() => confirmEdit(msg.id)}
                                className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors flex-shrink-0">
                                <Check size={10} className="text-white" />
                              </button>
                              <button onClick={() => setEditingId(null)}
                                className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors flex-shrink-0">
                                <X size={10} className="text-white" />
                              </button>
                            </div>
                          ) : (
                            msg.content && !msg.content.startsWith("[Fichier:") && (
                              <p className="text-sm">
                                {msg.content}
                                {msg.edited && (
                                  <span className={`text-[10px] ml-1 ${isMe ? "text-white/40" : "text-slate-300"}`}>
                                    (modifié)
                                  </span>
                                )}
                              </p>
                            )
                          )}

                          {!isEditing && (
                            <p className={`text-[10px] mt-1 ${isMe ? "text-white/60" : "text-slate-400"}`}>
                              {formatHeure(msg.timestamp)}
                              {isMe && <span className="ml-1">{isTemp ? "⏳" : msg.seen ? "✓✓" : "✓"}</span>}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>

              {/* Fichier attaché */}
              {attachedFile && (
                <div className="px-4 py-2 border-t border-slate-100 bg-white flex-shrink-0">
                  <div className="flex items-center gap-2 bg-navin-light px-3 py-1.5 rounded-lg w-fit">
                    {isImage(attachedFile.type)
                      ? <Image size={12} className="text-navin-primary" />
                      : <FileText size={12} className="text-navin-primary" />}
                    <span className="text-xs font-medium text-navin-dark truncate max-w-[160px]">
                      {replacingMessageId ? "Remplacer : " : ""}{attachedFile.name}
                    </span>
                    <button onClick={() => { setAttachedFile(null); setReplacingMessageId(null); }}
                      className="ml-1 text-slate-400 hover:text-red-500 transition-colors">
                      <X size={10} />
                    </button>
                  </div>
                </div>
              )}

              {/* Input */}
              <div className="px-4 py-3 border-t border-slate-100 bg-white flex-shrink-0">
                <div className="flex items-center gap-2 bg-slate-50 rounded-xl border border-slate-200 px-3 py-2">
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="text-slate-400 hover:text-navin-primary transition-colors flex-shrink-0">
                    <Paperclip size={15} />
                  </button>
                  <input type="text" value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    placeholder="Écrire un message..."
                    className="flex-1 bg-transparent text-sm text-navin-dark placeholder-slate-400 focus:outline-none"
                  />
                  <button onClick={sendMessage} disabled={!newMessage.trim() && !attachedFile}
                    className="w-7 h-7 rounded-lg bg-navin-primary flex items-center justify-center hover:bg-navin-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0">
                    <Send size={13} className="text-white" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Bouton flottant */}
      <button onClick={() => { setOpen(!open); if (open) setActiveConv(null); }}
        className={`relative w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-all
          ${open ? "bg-navin-secondary scale-95" : "bg-navin-dark hover:bg-navin-secondary hover:scale-105"}`}>
        <MessageCircle size={20} className="text-white" />
        {totalUnread > 0 && !open && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center">
            <span className="text-white text-[10px] font-bold">{totalUnread}</span>
          </span>
        )}
      </button>
    </div>
  );
}