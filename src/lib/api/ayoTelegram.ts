import { request } from "./core";

export interface AyoTelegramStatus {
  available: boolean;
  linked: boolean;
  name: string | null;
  linked_at: string | null;
  bot_username: string | null;
  bot_link: string | null;
}

export interface AyoTelegramCode {
  code: string;
  expires_in: number;
  bot_username: string;
  link: string;
}

export function getAyoTelegram() {
  return request<AyoTelegramStatus>("/ayo/telegram", { method: "GET" }, true);
}

export function getAyoTelegramCode() {
  return request<AyoTelegramCode>("/ayo/telegram/code", { method: "POST" }, true);
}

export function disconnectAyoTelegram() {
  return request<{ linked: boolean }>("/ayo/telegram", { method: "DELETE" }, true);
}
