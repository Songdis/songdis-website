import { request } from "./core";

export interface AyoWhatsAppStatus {
  available: boolean;
  linked: boolean;
  phone: string | null;
  linked_at: string | null;
  bot_number: string | null;
}

export interface AyoWhatsAppCode {
  code: string;
  expires_in: number;
  bot_number: string;
  wa_link: string;
}

export function getAyoWhatsApp() {
  return request<AyoWhatsAppStatus>("/ayo/whatsapp", { method: "GET" }, true);
}

export function getAyoWhatsAppCode() {
  return request<AyoWhatsAppCode>("/ayo/whatsapp/code", { method: "POST" }, true);
}

export function disconnectAyoWhatsApp() {
  return request<{ linked: boolean }>("/ayo/whatsapp", { method: "DELETE" }, true);
}
