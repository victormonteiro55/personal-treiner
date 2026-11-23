import React, { useState } from 'react';
import { MessageSquarePlus, Search, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { UserDirectoryEntry } from '../types/fitness';

export const MessagesView: React.FC = () => {
  const {
    profile,
    t,
    conversations,
    activeConversationId,
    setActiveConversationId,
    activeMessages,
    lookupUser,
    openChatWithUser,
    sendMessage,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResult, setSearchResult] = useState<UserDirectoryEntry | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState('');
  const [sending, setSending] = useState(false);

  if (!profile) return null;

  const activeConversation = conversations.find((c) => c.id === activeConversationId) ?? null;

  const handleFindUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    setSearchResult(null);
    if (!searchTerm.trim()) return;

    const found = await lookupUser(searchTerm);
    if (!found || found.uid === profile.uid) {
      setSearchError(t.messages.userNotFound);
      return;
    }
    setSearchResult(found);
  };

  const handleStartChat = async () => {
    if (!searchResult) return;
    await openChatWithUser({
      uid: searchResult.uid,
      displayName: searchResult.displayName,
      role: searchResult.role,
    });
    setSearchResult(null);
    setSearchTerm('');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftMessage.trim() || !activeConversation) return;
    setSending(true);
    try {
      await sendMessage(draftMessage);
      setDraftMessage('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          {t.messages.title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Direkte, private Echtzeit-Kommunikation zwischen Personal Trainern und Athleten ohne Einladungscode.
        </p>
      </div>

      {/* User Discovery Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <form onSubmit={handleFindUser} className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <label htmlFor="chat-user-search" className="sr-only">
              {t.messages.searchPlaceholder}
            </label>
            <input
              id="chat-user-search"
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.messages.searchPlaceholder}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{t.messages.searchButton}</span>
          </button>
        </form>

        {searchError && <p className="text-xs text-amber-700">{searchError}</p>}

        {searchResult && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">{searchResult.displayName}</p>
              <p className="text-xs text-slate-600">
                @{searchResult.username} · {t.roles[searchResult.role]}
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartChat}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
              <span>{t.messages.startConversation}</span>
            </button>
          </div>
        )}
      </div>

      {/* Split Messenger Layout */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
        {/* Left: Conversation List */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 text-xs font-semibold text-slate-500">
            {t.messages.conversations} ({conversations.length})
          </div>

          {conversations.length === 0 ? (
            <div className="p-6 text-xs text-slate-500 leading-relaxed">
              {t.messages.noConversations} {t.messages.startChatHint}
            </div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-y-auto flex-1">
              {conversations.map((conv) => {
                const isA = conv.userAId === profile.uid;
                const peerName = isA ? conv.userBName : conv.userAName;
                const peerRole = isA ? conv.userBRole : conv.userARole;
                const unread = isA ? conv.unreadForA : conv.unreadForB;
                const isActive = conv.id === activeConversationId;

                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setActiveConversationId(conv.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors flex items-start justify-between gap-2 ${
                      isActive ? 'bg-slate-900 text-white' : 'hover:bg-slate-50 text-slate-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{peerName}</p>
                      <p
                        className={`text-[11px] ${
                          isActive ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {t.roles[peerRole]}
                      </p>
                      {conv.lastMessage && (
                        <p
                          className={`mt-1 text-xs truncate ${
                            isActive ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {conv.lastMessage}
                        </p>
                      )}
                    </div>
                    {unread > 0 && (
                      <span className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded bg-emerald-500 text-white shrink-0">
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right: Active Thread */}
        <section className="md:col-span-8 flex flex-col h-[480px]">
          {activeConversation ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {activeConversation.userAId === profile.uid
                      ? activeConversation.userBName
                      : activeConversation.userAName}
                  </p>
                  <p className="text-xs text-slate-500">
                    {
                      t.roles[
                        activeConversation.userAId === profile.uid
                          ? activeConversation.userBRole
                          : activeConversation.userARole
                      ]
                    }
                  </p>
                </div>
              </div>

              <div className="flex-1 p-5 overflow-y-auto space-y-3 bg-slate-50/50">
                {activeMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-10">
                    Noch keine Nachrichten in dieser Unterhaltung.
                  </p>
                ) : (
                  activeMessages.map((msg) => {
                    const isMine = msg.senderId === profile.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm leading-relaxed ${
                            isMine
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-900'
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="mt-1 text-[10px] font-mono-tabular text-slate-400">
                          {new Date(msg.createdAt).toLocaleTimeString('de-DE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2.5"
              >
                <label htmlFor="chat-input" className="sr-only">
                  {t.messages.typeMessage}
                </label>
                <input
                  id="chat-input"
                  type="text"
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  placeholder={t.messages.typeMessage}
                  className="flex-1 px-3.5 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
                <button
                  type="submit"
                  disabled={sending || !draftMessage.trim()}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg flex items-center gap-2 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>{t.messages.send}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500 text-center">
              {t.messages.startChatHint}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
