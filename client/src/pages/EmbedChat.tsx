import { useEffect, useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { queryClient } from "@/lib/queryClient";
import { useLanguage } from "@/contexts/LanguageContext";
import { X } from "lucide-react";
import type { GroupChatMessage, GroupChatWithDetails } from "@/types/agent";

export default function EmbedChat() {
  const { embedCode } = useParams<{ embedCode: string }>();
  const [message, setMessage] = useState("");
  const [userName, setUserName] = useState("");
  const [showNamePrompt, setShowNamePrompt] = useState(false);
  const [tempName, setTempName] = useState("");
  const [isWaitingForResponse, setIsWaitingForResponse] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();

  // 로컬스토리지에서 사용자 이름 로드 또는 언어별 게스트 이름 자동 설정
  useEffect(() => {
    const savedName = localStorage.getItem("embedChatName");
    if (savedName) {
      setUserName(savedName);
    } else {
      // 언어에 따라 자동으로 게스트 이름 설정
      const guestName = language === 'en' ? 'Guest' : language === 'jp' ? 'ゲスト' : '게스트';
      setUserName(guestName);
      localStorage.setItem("embedChatName", guestName);
    }
  }, [language]);

  const { data: groupChat, isLoading: isLoadingChat, error: chatError, fetchStatus } = useQuery<GroupChatWithDetails>({
    queryKey: [`/api/embed/${embedCode}`],
    queryFn: async () => {
      const res = await fetch(`/api/embed/${embedCode}`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${await res.text() || res.statusText}`);
      }
      return res.json();
    },
    enabled: !!embedCode,
    retry: false,
    staleTime: 0,
  });

  const { data: messages = [], isLoading: isLoadingMessages, error: messagesError, fetchStatus: messagesFetchStatus} = useQuery<GroupChatMessage[]>({
    queryKey: [`/api/embed/${embedCode}/messages`],
    queryFn: async () => {
      const res = await fetch(`/api/embed/${embedCode}/messages`, {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error(`${res.status}: ${await res.text() || res.statusText}`);
      }
      return res.json();
    },
    enabled: !!embedCode,
    refetchInterval: 3000,
    retry: false,
    staleTime: 0,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, senderName }: { content: string; senderName: string }) => {
      const res = await fetch(`/api/embed/${embedCode}/messages`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ content, senderName }),
      });
      if (!res.ok) {
        const error = await res.text();
        throw new Error(error || "Failed to send message");
      }
      return res.json();
    },
    onSuccess: () => {
      setMessage("");
      console.log('[SPINNER] Setting isWaitingForResponse = true');
      setIsWaitingForResponse(true);
      queryClient.invalidateQueries({ queryKey: [`/api/embed/${embedCode}/messages`] });
    },
  });

  const handleSendMessage = () => {
    if (!message.trim() || !userName) return;
    sendMessageMutation.mutate({ content: message.trim(), senderName: userName });
  };

  const handleSaveName = () => {
    if (!tempName.trim()) return;
    localStorage.setItem("embedChatName", tempName.trim());
    setUserName(tempName.trim());
    setShowNamePrompt(false);
  };

  // 새 메시지가 추가될 때마다 스크롤을 맨 아래로 이동
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  // 봇 응답이 도착하면 스피너 숨김
  useEffect(() => {
    console.log('[SPINNER] useEffect - messages.length:', messages.length, 'isWaitingForResponse:', isWaitingForResponse);
    if (messages.length > 0 && isWaitingForResponse) {
      const lastMessage = messages[messages.length - 1];
      console.log('[SPINNER] lastMessage:', lastMessage, 'hasAgentId:', !!lastMessage.agentId);
      // 마지막 메시지가 봇 메시지(agentId가 있음)라면 스피너 숨김
      if (lastMessage.agentId) {
        console.log('[SPINNER] Setting isWaitingForResponse = false (bot message received)');
        setIsWaitingForResponse(false);
      }
    }
  }, [messages, isWaitingForResponse]);

  useEffect(() => {
    console.log('[EMBED] embedCode:', embedCode);
    console.log('[EMBED] isLoadingChat:', isLoadingChat, 'fetchStatus:', fetchStatus, 'chatError:', chatError);
    console.log('[EMBED] isLoadingMessages:', isLoadingMessages, 'messagesFetchStatus:', messagesFetchStatus, 'messagesError:', messagesError);
    console.log('[EMBED] groupChat:', groupChat);
    console.log('[EMBED] messages:', messages);
    
    if (chatError) {
      console.error('[EMBED] Chat Error:', chatError);
    }
    if (messagesError) {
      console.error('[EMBED] Messages Error:', messagesError);
    }
  }, [embedCode, isLoadingChat, isLoadingMessages, groupChat, messages, chatError, messagesError, fetchStatus, messagesFetchStatus]);

  if (chatError || messagesError) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-2">오류 발생</h2>
          <p className="text-gray-600">{(chatError as Error)?.message || (messagesError as Error)?.message}</p>
        </div>
      </div>
    );
  }

  if (isLoadingChat || isLoadingMessages) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!groupChat) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-2">채팅방을 찾을 수 없습니다</h2>
          <p className="text-gray-600">유효한 임베드 코드가 아닙니다.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-white">
      {/* 이름 입력 모달 */}
      {showNamePrompt && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm w-full mx-4">
            <h2 className="text-xl font-bold mb-4">이름을 입력해주세요</h2>
            <input
              type="text"
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSaveName()}
              placeholder="닉네임"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 mb-4"
              autoFocus
            />
            <button
              onClick={handleSaveName}
              disabled={!tempName.trim()}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              시작하기
            </button>
          </div>
        </div>
      )}

      <div className="bg-blue-600 text-white px-2 py-2 flex-shrink-0 flex justify-end">
        <button
          onClick={() => window.parent.postMessage({ type: 'closeChat' }, '*')}
          className="p-1 hover:bg-white/20 rounded-full transition-colors"
          aria-label="채팅 닫기"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => {
          const isBot = !!msg.agentId;
          const senderName = isBot 
            ? msg.agent?.name || '챗봇'
            : msg.sender?.name || msg.sender?.username || '사용자';

          return (
            <div
              key={msg.id}
              className={`flex ${isBot ? 'justify-start' : 'justify-end'}`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 ${
                  isBot
                    ? 'bg-gray-100 text-gray-900'
                    : 'bg-blue-600 text-white'
                }`}
              >
                {isBot && (
                  <div className="text-xs font-semibold mb-1 opacity-70">
                    {senderName}
                  </div>
                )}
                <div className="whitespace-pre-wrap break-words">
                  {msg.content}
                </div>
                <div className={`text-xs mt-1 ${isBot ? 'text-gray-500' : 'text-blue-100'}`}>
                  {new Date(msg.createdAt).toLocaleTimeString('ko-KR', {
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>
              </div>
            </div>
          );
        })}
        
        {/* 챗봇 응답 대기 중 스피너 */}
        {isWaitingForResponse && (
          <div className="flex justify-start">
            <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-gray-100">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
                <span className="text-sm text-gray-500">답변을 준비하는 중...</span>
              </div>
            </div>
          </div>
        )}
        
        {/* 스크롤 타겟 (자동 스크롤용) */}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-gray-200 px-4 py-3 flex-shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
            placeholder="메시지를 입력하세요"
            className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600"
            disabled={sendMessageMutation.isPending || !userName}
          />
          <button
            onClick={handleSendMessage}
            disabled={sendMessageMutation.isPending || !message.trim() || !userName}
            className="px-6 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {sendMessageMutation.isPending ? "전송중..." : "전송"}
          </button>
        </div>
      </div>
    </div>
  );
}
