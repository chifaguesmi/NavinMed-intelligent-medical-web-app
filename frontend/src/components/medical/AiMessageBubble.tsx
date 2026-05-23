import React from "react";

export type ChatMessage = {
  id: string;
  role: "bot" | "user";
  text: string;
};

export default function AiMessageBubble({
  message,
  leftIcon,
}: {
  message: ChatMessage;
  leftIcon: React.ReactNode;
}) {
  const isBot = message.role === "bot";

  return (
    <div className={`flex gap-3 ${isBot ? "items-start" : "items-start justify-end"}`}>
      {isBot && (
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navin-light text-navin-primary">
          {leftIcon}
        </div>
      )}

      <div
        className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isBot
            ? "bg-slate-100 text-slate-800"
            : "bg-white border border-slate-200 text-slate-800"
        }`}
      >
        {message.text}
      </div>

      {!isBot && (
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-navin-accent text-white">
          {leftIcon}
        </div>
      )}
    </div>
  );
}