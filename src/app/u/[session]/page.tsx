"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { BASE_URL } from "@/lib/api/core";

type Phase = "loading" | "ready" | "uploading" | "done" | "closed" | "expired";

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
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!session) return;
    fetch(endpoint, { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (res.status === 403) return setPhase("expired");
        const data = await res.json();
        if (data.channel) setChannel(data.channel);
        setPhase(data.open ? "ready" : "closed");
      })
      .catch(() => setPhase("expired"));
  }, [endpoint, session]);

  const upload = () => {
    if (!file) return;
    const data = new FormData();
    data.append("audio", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.setRequestHeader("Accept", "application/json");
    setPhase("uploading");
    setMessage("Uploading…");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let text = "Something went wrong. Please try again.";
      try {
        text = JSON.parse(xhr.responseText).message || text;
      } catch {}
      if (xhr.status === 403) text = `This link has expired. Send RELEASE on ${channel} to get a new one.`;
      setMessage(text);
      if (xhr.status >= 400) {
        setPhase("ready");
      } else {
        setProgress(100);
        setPhase("done");
      }
    };
    xhr.onerror = () => {
      setMessage("Upload failed. Check your connection and try again.");
      setPhase("ready");
    };
    xhr.send(data);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0b0b0f] p-6 text-[#f5f5f7]">
      <meta name="robots" content="noindex" />
      <div className="w-full max-w-[420px] rounded-[20px] bg-[#16161d] p-7">
        <h1 className="mb-2 text-[22px] font-semibold">Upload your song</h1>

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
              Choose the finished song (WAV, FLAC, MP3, M4A or AAC). When it&apos;s done, go back to {channel} and Ayo will carry on.
            </p>
            {phase !== "done" && (
              <>
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  disabled={phase === "uploading"}
                  className="block w-full rounded-[14px] border-2 border-dashed border-[#3a3a48] px-4 py-7 text-center text-[#d0d0da]"
                >
                  {file ? file.name : "Tap to choose your file"}
                </button>
                <input
                  ref={input}
                  type="file"
                  accept=".wav,.flac,.mp3,.m4a,.aac,audio/*"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  onClick={upload}
                  disabled={!file || phase === "uploading"}
                  className="mt-4 w-full rounded-xl bg-[#25d366] p-3.5 text-base font-semibold text-[#0b0b0f] disabled:opacity-50"
                >
                  Upload
                </button>
              </>
            )}
            {phase !== "ready" && (
              <div className="mt-4 h-2 overflow-hidden rounded bg-[#2a2a35]">
                <span className="block h-full bg-[#25d366] transition-all" style={{ width: `${progress}%` }} />
              </div>
            )}
            {message && <div className="mt-4 font-semibold">{message}</div>}
          </>
        )}
      </div>
    </main>
  );
}
