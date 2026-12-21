"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AyoWhatsAppConnect from "@/components/dashboard/ayo/AyoWhatsAppConnect";
import AyoTelegramConnect from "@/components/dashboard/ayo/AyoTelegramConnect";
import {
  chatStream,
  type ChatMessage,
} from "@/lib/api/ayo";

interface Message {
  id: string;
  role: "ayo" | "user";
  content: string;
  chips?: string[];
  timestamp: Date;
}

const RELEASE_TAG = /\[RELEASE_BUTTON\]/g;
const PARTIAL_TAG = /\[[A-Z_]{0,14}$/;

function AyoMessage({ message, onChipClick }: { message: Message; onChipClick?: (chip: string) => void }) {
  const t = useTranslations("dashboard.ayo.chat");
  const release = message.content.includes("[RELEASE_BUTTON]");
  const text = message.content.replace(RELEASE_TAG, "").replace(PARTIAL_TAG, "").trim();
  return (
    <div className="flex items-start gap-3 max-w-[90%] sm:max-w-[80%]">
      <div className="w-9 h-9 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0 mt-1">
        <Image src="/images/ayo.png" alt="Ayo" width={18} height={18} unoptimized />
      </div>
      <div className="flex flex-col gap-2">
        <div className="rounded-2xl rounded-ss-none bg-[#1A0808] border border-white/[0.07] px-5 py-4">
          <p className="font-body text-white/80 text-sm leading-relaxed whitespace-pre-line">{text}</p>
        </div>
        {release && (
          <button onClick={() => window.dispatchEvent(new Event("songdis:open-upload"))}
            className="self-start inline-flex items-center gap-2 rounded-full bg-[#C30100] hover:bg-[#a30100] text-white font-heading uppercase text-[11px] tracking-widest px-5 py-2.5 transition-colors">
            {t("releaseButton")}
          </button>
        )}
        {message.chips && message.chips.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {message.chips.map((chip) => (
              <button key={chip} onClick={() => onChipClick?.(chip)}
                className="font-body text-white text-xs bg-[#C30100]/20 border border-[#C30100]/30 hover:bg-[#C30100]/40 rounded-full px-3 py-1.5 transition-colors">
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function UserMessage({ message }: { message: Message }) {
  return (
    <div className="flex items-start gap-3 justify-end">
      <div className="rounded-2xl rounded-se-none bg-[#C30100]/15 border border-[#C30100]/20 px-4 sm:px-5 py-3 sm:py-4 max-w-[90%] sm:max-w-[75%]">
        <p className="font-body text-white/80 text-sm leading-relaxed">{message.content}</p>
      </div>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-start gap-3 max-w-[90%] sm:max-w-[80%]">
      <div className="w-9 h-9 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0">
        <Image src="/images/ayo.png" alt="Ayo" width={18} height={18} unoptimized />
      </div>
      <div className="rounded-2xl rounded-ss-none bg-[#1A0808] border border-white/[0.07] px-5 py-4">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="w-1.5 h-1.5 rounded-full bg-white/40 animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

function ChatTab({ initialMessage, typing, onTyping }: { initialMessage?: string; typing: boolean; onTyping: (on: boolean) => void }) {
  const t = useTranslations("dashboard.ayo.chat");
  const [messages, setMessages] = useState<Message[]>(() => [{
    id: "initial",
    role: "ayo",
    content: t("welcome"),
    chips: [t("chips.pitch"), t("chips.plan"), t("chips.grow"), t("chips.bio")],
    timestamp: new Date(),
  }]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const sentInitialRef = useRef(false);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!typing) return;
    const id = setTimeout(() => bottomRef.current?.scrollIntoView({ block: "nearest" }), 350);
    return () => clearTimeout(id);
  }, [typing]);

  useEffect(() => {
    if (initialMessage && !sentInitialRef.current && !isLoading) {
      sentInitialRef.current = true;
      sendMessage(initialMessage);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMessage]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: text.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const history: ChatMessage[] = messages
        /*
         * Drop the greeting, and drop anything with no text.
         *
         * The API validates messages.*.content as required, so a single empty message
         * anywhere in the history fails the whole request with "The messages.N.content
         * field is required" — the conversation then stays broken for every subsequent
         * turn, because the empty message is still sitting in state. An empty assistant
         * bubble should never be created (see the reply handling below), but this makes a
         * conversation that already has one recoverable rather than permanently stuck.
         */
        .filter((m) => m.id !== "initial" && m.content.trim() !== "")
        .map((m) => ({
          role: m.role === "ayo" ? ("assistant" as const) : ("user" as const),
          content: m.content,
        }));

      history.push({ role: "user", content: text.trim() });

      /*
       * The reply is streamed into one bubble as it is written.
       *
       * Ayo's answers are long — a couple of thousand tokens — so waiting for the whole
       * thing meant ten to fifteen seconds of a typing dot and then a wall of text. The
       * first words now arrive in about a second.
       *
       * The bubble is created on the first fragment, not before, so a failure that produces
       * nothing never leaves an empty box behind.
       */
      const replyId = `ayo-${Date.now()}`;
      let started = false;

      const { reply, truncated, error } = await chatStream(history, (delta) => {
        if (!started) {
          started = true;
          // The typing dot has served its purpose once real text is on screen.
          setIsLoading(false);
          setMessages((prev) => [...prev, {
            id: replyId,
            role: "ayo",
            content: delta,
            timestamp: new Date(),
          }]);
          return;
        }

        setMessages((prev) => prev.map((m) =>
          m.id === replyId ? { ...m, content: m.content + delta } : m
        ));
      }, undefined, { releaseButton: true });

      const finalReply = reply.trim();

      if (finalReply === "") {
        /*
         * Never store an empty bubble. An empty reply would render as a blank box and,
         * worse, be sent back in the next request's history where the API rejects it as
         * a missing field — breaking every following turn, not just this one.
         */
        setMessages((prev) => [...prev.filter((m) => m.id !== replyId), {
          id: `err-${Date.now()}`,
          role: "ayo",
          content: error
            ? t("connectionError")
            : t("emptyReply"),
          timestamp: new Date(),
        }]);
      } else {
        // Truncated replies stop mid-sentence; the chip re-asks in one tap. An error that
        // arrived mid-answer is treated the same way: there is more to say.
        setMessages((prev) => prev.map((m) =>
          m.id === replyId
            ? {
                ...m,
                content: finalReply,
                chips: truncated || error ? [t("finish")] : undefined,
              }
            : m
        ));
      }
    } catch {
      setMessages((prev) => [...prev, {
        id: `err-${Date.now()}`,
        role: "ayo",
        content: t("connectionError"),
        timestamp: new Date(),
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  /*
   * h-full, not a 100vh calculation.
   *
   * This was h-[calc(100vh-240px)] with a min-height, which guessed at the height of the
   * chrome above it. The guess was wrong: this sits inside DashboardLayout's <main>, which
   * is already shorter than the viewport (header above, its own pb-6/pb-8 below), so the
   * panel came out taller than the space it had. <main> then grew a scrollbar of its own on
   * top of the message list's — the two stacked bars down the right of the Ayo page. The
   * min-height made it worse on short windows.
   *
   * <main> is flex-1 inside an h-screen overflow-hidden column, so its height is definite
   * and h-full resolves against the real space rather than an estimate. min-h-0 lets the
   * message list shrink instead of pushing the composer off the bottom.
   */
  return (
    <div className={`flex flex-col flex-1 ${typing ? "min-h-0" : "min-h-[24rem]"}`}>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-5 pe-2 pb-4">
        {messages.map((m) =>
          m.role === "ayo"
            ? <AyoMessage key={m.id} message={m} onChipClick={(chip) => sendMessage(chip)} />
            : <UserMessage key={m.id} message={m} />
        )}
        {isLoading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="shrink-0 pt-4 border-t border-white/[0.06]">
        <div className="flex items-end gap-3 rounded-2xl border border-white/[0.08] bg-[#180F0F] px-4 py-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); }
            }}
            onFocus={() => onTyping(true)}
            onBlur={() => onTyping(false)}
            placeholder={t("placeholder")}
            rows={1}
            className="flex-1 bg-transparent font-body text-white text-base placeholder:text-white/25 outline-none resize-none"
          />
          <button
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => sendMessage(input)}
            disabled={isLoading || !input.trim()}
            className="shrink-0 w-9 h-9 rounded-full bg-[#C30100] flex items-center justify-center hover:bg-[#a80000] transition-colors disabled:opacity-40"
          >
            <SendIcon />
          </button>
        </div>
        <p className="font-body text-white/20 text-[10px] text-center mt-2">
          {t("disclaimer")}
        </p>
      </div>
    </div>
  );
}

function AyoAIContent() {
  const searchParams = useSearchParams();
  const t = useTranslations("dashboard.ayo");
  const [typing, setTyping] = useState(false);

  return (
    <DashboardLayout pageTitle="Ayo" fullHeight>
      <div className="flex flex-col gap-5 h-full min-h-0">

        <div className={typing ? "hidden sm:contents" : "contents"}>
        {/* Header */}
        <div className="rounded-2xl border border-white/[0.06] bg-[#180F0F] p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center shrink-0">
              <Image src="/images/ayo.png" alt="Ayo" width={22} height={22} unoptimized />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-heading text-white uppercase text-sm tracking-wide">Ayo</p>
                <span className="font-body text-[10px] text-yellow-400 bg-yellow-400/10 border border-yellow-400/30 rounded-full px-2 py-0.5 uppercase tracking-wider">{t("aiPowered")}</span>
              </div>
              <p className="font-body text-white/50 text-xs mt-0.5">
                {t("tagline")}
              </p>
            </div>
          </div>
        </div>

        <AyoWhatsAppConnect />
        <AyoTelegramConnect />
        </div>

        <ChatTab initialMessage={searchParams.get("msg") ?? undefined} typing={typing} onTyping={setTyping} />

      </div>
    </DashboardLayout>
  );
}

export default function AyoAIPage() {
  return (
    <Suspense>
      <AyoAIContent />
    </Suspense>
  );
}

function SendIcon() { return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>; }
