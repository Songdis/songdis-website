import { request } from "./core";

export type SoFarKind = "streams" | "first_steps" | "quiet";

export interface SoFarProfile {
  id: number;
  name: string | null;
  image: string | null;
  kind: SoFarKind | null;
  viewed: boolean;
}

export interface SoFarRecap {
  year: number;
  kind: SoFarKind;
  artist: { id: number; name: string | null; image: string | null };
  from: string;
  through: string | null;
  streams: number;
  tracks_streamed: number;
  countries_count: number;
  top_tracks: { title: string; streams: number; cover?: string | null; audio?: string | null }[];
  platforms: { key: string; streams: number; share: number }[];
  top_countries: { code: string; streams: number }[];
  best_month: { month: string; streams: number } | null;
  listeners: {
    age: { key: string; share: number } | null;
    gender: { key: string; share: number } | null;
  };
  songs?: { title: string; cover: string; audio?: string | null }[];
  social?: {
    tiktok_views: number;
    tiktok_top: { title: string; views: number; cover: string | null; audio?: string | null } | null;
    ugc_views: number;
    ugc_platforms: { key: string; views: number }[];
    through: string | null;
  } | null;
  releases: { count: number; titles: string[]; items?: { title: string; cover: string | null; audio?: string | null }[] };
  rank_percent: number | null;
  ayo_line: string | null;
  generated_at: string;
}

export function getSoFarProfiles() {
  return request<{ year: number; profiles: SoFarProfile[] }>("/so-far", { method: "GET" }, true);
}

export function getSoFar(profileId: number) {
  return request<SoFarRecap>(`/so-far/${profileId}`, { method: "GET" }, true);
}
