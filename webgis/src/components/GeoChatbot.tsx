"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  MapPin,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import DeerMascot from "@/components/DeerMascot";
import type { ChatMapAction } from "@/app/api/chat/route";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  actions?: ChatMapAction[];
  engine?: string;
}

const QUICK_PROMPTS = [
  "Dự báo Đồng Nai năm 2030 (Markov)",
  "Huyện nào biến động mạnh nhất?",
  "Dự báo Long Thành năm 2030",
  "So sánh Long Thành và Vĩnh Cửu",
  "Khối tích 3D và chiều cao ở Biên Hòa",
  "Sức khỏe sinh thái EHI & giá trị ESV",
];

interface GeoChatbotProps {
  open: boolean;
  onClose: () => void;
  selectedUnitGid: string;
  activeYear: number;
  onExecuteAction: (action: ChatMapAction) => void;
}

function renderFormattedText(text: string) {
  // Chuyen **in dam** va *in nghieng* don gian thanh JSX an toan (khong dung dangerouslySetInnerHTML)
  return text.split("\n").map((line, li) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <div key={li} className={line.trim() === "" ? "h-1.5" : ""}>
        {parts.map((part, pi) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return (
              <strong key={pi} className="font-bold text-slate-950">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={pi}>{part}</span>;
        })}
      </div>
    );
  });
}

export default function GeoChatbot({
  open,
  onClose,
  selectedUnitGid,
  activeYear,
  onExecuteAction,
}: GeoChatbotProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Chào bạn! Mình là **Nai Chatbot** — trợ lý dữ liệu WebGIS Đồng Nai (truy vấn trực tiếp **PostGIS**).\nHãy bấm 1 câu gợi ý bên dưới hoặc hỏi mình về **dự báo năm 2030**, 11 huyện/TP, bản đồ 3D hay sức khỏe sinh thái ESV!",
      engine: "postgis",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const msgSeqRef = useRef<number>(1);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, loading]);

  const sendMessage = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || loading) return;

    const userId = `u-${(msgSeqRef.current += 1)}`;
    const userMsg: ChatMessage = {
      id: userId,
      role: "user",
      content: q,
    };
    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: q,
          currentUnitGid: selectedUnitGid,
          currentYear: activeYear,
        }),
      });
      const data = await res.json();
      const botId = `a-${(msgSeqRef.current += 1)}`;
      setMessages((prev) => [
        ...prev,
        {
          id: botId,
          role: "assistant",
          content: data.reply || "Không có phản hồi.",
          actions: Array.isArray(data.actions) ? data.actions : [],
          engine: data.engine || "postgis",
        },
      ]);
    } catch {
      const errId = `e-${(msgSeqRef.current += 1)}`;
      setMessages((prev) => [
        ...prev,
        {
          id: errId,
          role: "assistant",
          content: "Không kết nối được máy chủ hỏi đáp. Vui lòng thử lại.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[700] flex h-[500px] max-h-[82vh] w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
      {/* Header Nai Chatbot */}
      <div className="flex items-center justify-between bg-slate-900 px-3.5 py-2.5 text-white">
        <div className="flex items-center gap-2.5">
          <DeerMascot className="h-8 w-8 shrink-0 drop-shadow-sm" />
          <div>
            <div className="text-xs font-extrabold tracking-wide text-amber-300">
              Nai Chatbot
            </div>
            <div className="flex items-center gap-1 text-[10px] text-emerald-300">
              <Sparkles className="h-2.5 w-2.5" /> Trợ lý WebGIS Đồng Nai • PostGIS
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() =>
              setMessages([
                {
                  id: "welcome-reset",
                  role: "assistant",
                  content:
                    "Nai Chatbot đã làm mới hội thoại! Bạn muốn xem **dự báo năm 2030**, tra cứu huyện nào hay chỉ số 3D/Sinh thái nào?",
                  engine: "postgis",
                },
              ])
            }
            title="Làm mới hội thoại"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Thu gọn Nai Chatbot"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Noi dung tin nhan */}
      <div className="flex-1 overflow-y-auto bg-slate-50/70 p-3 space-y-3 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex gap-2 ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {m.role === "assistant" && (
              <div className="mt-0.5 shrink-0">
                <DeerMascot className="h-6 w-6" />
              </div>
            )}
            <div
              className={`max-w-[84%] rounded-2xl px-3 py-2 leading-relaxed shadow-xs ${
                m.role === "user"
                  ? "bg-sky-600 text-white rounded-br-sm"
                  : "border border-slate-200 bg-white text-slate-700 rounded-bl-sm"
              }`}
            >
              <div>{m.role === "user" ? m.content : renderFormattedText(m.content)}</div>

              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                  {m.actions.map((act, idx) => (
                    <button
                      key={idx}
                      onClick={() => onExecuteAction(act)}
                      className="flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[10.5px] font-semibold text-sky-700 transition hover:bg-sky-600 hover:text-white"
                    >
                      <MapPin className="h-3 w-3" />
                      {act.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {m.role === "user" && (
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-600">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-slate-500">
            <div className="relative flex h-6 w-6 items-center justify-center">
              <DeerMascot className="h-6 w-6 opacity-80" />
              <Loader2 className="absolute -bottom-0.5 -right-0.5 h-3 w-3 animate-spin text-amber-600" />
            </div>
            <span className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px]">
              Nai Chatbot đang tra cứu PostGIS...
            </span>
          </div>
        )}

        {/* Goi y cau hoi nhanh khi moi mo */}
        {messages.length <= 1 && (
          <div className="pt-1">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Gợi ý hỏi nhanh
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  onClick={() => void sendMessage(q)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* O nhap cau hoi */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex items-center gap-1.5 border-t border-slate-200 bg-white p-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi Nai Chatbot về dự báo 2030, huyện, 3D, ESV..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-sky-500 focus:bg-white"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-40"
          title="Gửi câu hỏi"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
