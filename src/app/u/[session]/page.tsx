"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { BASE_URL } from "@/lib/api/core";

type Phase = "loading" | "ready" | "uploading" | "done" | "closed" | "expired";
type Item = { name: string; state: "waiting" | "uploading" | "done" | "failed"; progress: number; note?: string };

export default function ChatUploadPage() {
  const params = useParams();
  const search = useSearchParams();
  const session = String(params?.session ?? "").replace(/\D/g, "");
  const query = new URLSearchParams({
    expires: search.get("expires") ?? "",
    signature: search.get("signature") ?? "",
  }).toString();
  const endpoint = `${BASE_URL}/wa/upload/${session}?${query}`;

  const [phase, setPhase] = useState<Phase>(session ? "loading" : "expired");
  const [channel, setChannel] = useState("the chat");
  const [album, setAlbum] = useState(false);
  const [room, setRoom] = useState(1);
  const [files, setFiles] = useState<File[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!session) return;
    fetch(endpoint, { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (res.status === 403) return setPhase("expired");
        const data = await res.json();
        if (data.channel) setChannel(data.channel);
        if (data.album) {
          setAlbum(true);
          setRoom(Math.max(0, Number(data.max ?? 15) - Number(data.count ?? 0)));
        }
        setPhase(data.open ? "ready" : "closed");
      })
      .catch(() => setPhase("expired"));
  }, [endpoint, session]);

  const send = (file: File, onProgress: (p: number) => void) =>
    new Promise<{ ok: boolean; text: string; expired: boolean }>((resolve) => {
      const data = new FormData();
      data.append("audio", file);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", endpoint);
      xhr.setRequestHeader("Accept", "application/json");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let text = "Something went wrong. Please try again.";
        try {
          text = JSON.parse(xhr.responseText).message || text;
        } catch {}
        resolve({ ok: xhr.status < 400, text, expired: xhr.status === 403 });
      };
      xhr.onerror = () => resolve({ ok: false, text: "Upload failed. Check your connection and try again.", expired: false });
      xhr.send(data);
    });

  const upload = async () => {
    if (!files.length) return;
    setPhase("uploading");
    setMessage("");
    const list: Item[] = files.map((f) => ({ name: f.name, state: "waiting", progress: 0 }));
    setItems([...list]);
    let sent = 0;
    for (let i = 0; i < files.length; i++) {
      list[i] = { ...list[i], state: "uploading" };
      setItems([...list]);
      const res = await send(files[i], (p) => {
        list[i] = { ...list[i], progress: p };
        setItems([...list]);
      });
      if (res.expired) {
        setMessage(`This link has expired. Send RELEASE on ${channel} to get a new one.`);
        list[i] = { ...list[i], state: "failed" };
        setItems([...list]);
        setPhase("ready");
        return;
      }
      list[i] = { ...list[i], state: res.ok ? "done" : "failed", progress: res.ok ? 100 : list[i].progress, note: res.text };
      setItems([...list]);
      if (res.ok) sent++;
    }
    setFiles([]);
    setRoom((r) => Math.max(0, r - sent));
    if (!album) {
      setMessage(list[0]?.note ?? "");
      setPhase(list[0]?.state === "done" ? "done" : "ready");
      return;
    }
    setMessage(sent ? `${sent} track${sent === 1 ? "" : "s"} added. Go back to ${channel}, or add more here.` : "Nothing was added. Please try again.");
    setPhase("ready");
  };

  const pick = (chosen: FileList | null) => {
    const all = Array.from(chosen ?? []);
    setFiles(album ? all.slice(0, room) : all.slice(0, 1));
    setItems([]);
    setMessage(album && all.length > room ? `Only ${room} more track${room === 1 ? "" : "s"} fit, so I kept the first ${room}.` : "");
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0b0f] p-6 text-[#f5f5f7]">
      <meta name="robots" content="noindex" />
      <div className="w-full max-w-[420px] rounded-[20px] bg-[#16161d] p-7">
        <h1 className="mb-2 text-[22px] font-semibold">{album ? "Upload your tracks" : "Upload your song"}</h1>

        {phase === "loading" && <p className="text-[#b4b4c0]">Checking your link…</p>}

        {phase === "expired" && (
          <p className="leading-relaxed text-[#b4b4c0]">
            This link has expired or isn&apos;t valid. Go back to the chat and send <strong>RELEASE</strong> to get a new one.
          </p>
        )}

        {phase === "closed" && (
          <p className="leading-relaxed text-[#b4b4c0]">
            This link has already been used or has expired. Go back to {channel}, or send <strong>RELEASE</strong> there to start again.
          </p>
        )}

        {(phase === "ready" || phase === "uploading" || phase === "done") && (
          <>
            <p className="mb-5 leading-relaxed text-[#b4b4c0]">
              {album
                ? `Choose your tracks (WAV, FLAC, MP3, M4A or AAC). You can pick several at once. They go in the order you pick them, and you can fix the order in ${channel}. ${room} more can fit.`
                : <>Choose the finished song (WAV, FLAC, MP3, M4A or AAC). When it&apos;s done, go back to {channel} and Ayo will carry on.</>}
            </p>
            {phase !== "done" && (!album || room > 0) && (
              <>
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  disabled={phase === "uploading"}
                  className="block w-full rounded-[14px] border-2 border-dashed border-[#3a3a48] px-4 py-7 text-center text-[#d0d0da]"
                >
                  {files.length === 0
                    ? album ? "Tap to choose your tracks" : "Tap to choose your file"
                    : files.length === 1 ? files[0].name : `${files.length} files chosen`}
                </button>
                <input
                  ref={input}
                  type="file"
                  multiple={album}
                  accept=".wav,.flac,.mp3,.m4a,.aac,audio/*"
                  className="hidden"
                  onChange={(e) => {
                    pick(e.target.files);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={upload}
                  disabled={!files.length || phase === "uploading"}
                  className="mt-4 w-full rounded-xl bg-[#25d366] p-3.5 text-base font-semibold text-[#0b0b0f] disabled:opacity-50"
                >
                  Upload
                </button>
              </>
            )}
            {items.length > 0 && (
              <ul className="mt-4 space-y-3">
                {items.map((it, i) => (
                  <li key={i}>
                    <div className="mb-1 flex justify-between gap-3 text-sm">
                      <span className="truncate text-[#d0d0da]">{it.name}</span>
                      <span className={it.state === "failed" ? "text-[#ff6b6b]" : "text-[#b4b4c0]"}>
                        {it.state === "waiting" ? "Waiting" : it.state === "uploading" ? `${it.progress}%` : it.state === "done" ? "✓" : "Failed"}
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded bg-[#2a2a35]">
                      <span
                        className={`block h-full transition-all ${it.state === "failed" ? "bg-[#ff6b6b]" : "bg-[#25d366]"}`}
                        style={{ width: `${it.progress}%` }}
                      />
                    </div>
                    {it.state === "failed" && it.note && <p className="mt-1 text-xs text-[#ff6b6b]">{it.note}</p>}
                  </li>
                ))}
              </ul>
            )}
            {message && <div className="mt-4 font-semibold">{message}</div>}
          </>
        )}
      </div>
    </main>
  );
}
