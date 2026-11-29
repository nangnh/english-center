"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  playText,
  stopCurrent,
  type AudioEnv,
  type AudioManifest,
} from "@/lib/audio";
import { getAudioManifest } from "@/lib/audioManifest";
import { cancelSpeech, getBrowserSpeechEnv } from "@/lib/speech";

interface AudioButtonProps {
  text: string;
  // Gọi khi phát hiện không phát được -> trang cho phép chuyển sang câu đọc.
  onUnavailable?: () => void;
  label?: string;
  /** Ngôn ngữ của label (vd "en"); khi có, nút và chữ hiển thị mang lang để
   *  trình đọc màn hình đọc tên nút đúng giọng (DA-08). */
  labelLang?: string;
  /** pill: nút viên mặc định; round: nút tròn lớn; small: viên nhỏ trong khung phản hồi. */
  variant?: "pill" | "round" | "small";
}

// Trạng thái nút theo thiết kế (R6):
//  - idle: sẵn sàng phát.
//  - playing: đang phát (hiển thị chỉ báo + aria-busy — R6.4).
//  - error: phát hỏng sau khi bấm, GIỮ nút kích hoạt lại được (R6.7).
//  - unavailable: cả tệp lẫn Web Speech đều không khả dụng → disable nút,
//    giữ thông báo cố định, gọi onUnavailable (R3.4, R6.6).
type Status = "idle" | "playing" | "error" | "unavailable";

const UNAVAILABLE_MESSAGE =
  "Không phát được giọng tiếng Anh trên thiết bị này.";
const ERROR_MESSAGE = "Không phát được âm thanh. Hãy thử lại.";

export function AudioButton({
  text,
  onUnavailable,
  label,
  labelLang,
  variant = "pill",
}: AudioButtonProps) {
  // AudioEnv được dựng LAZILY khi người dùng tương tác — KHÔNG tạo
  // HTMLAudioElement nào lúc mở trang (R5.5). Chỉ manifest JSON nhỏ được tải
  // (qua getAudioManifest), không bao giờ preload các tệp .mp3.
  const envRef = useRef<AudioEnv | null>(null);
  const manifestRef = useRef<AudioManifest | null>(null);
  const mountedRef = useRef(true);
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      // Hủy mọi phát (tệp + Web Speech) khi unmount.
      const env = envRef.current;
      if (env) {
        stopCurrent(env);
        cancelSpeech(env.speechEnv);
      }
    };
  }, []);

  // Dựng AudioEnv một lần, chỉ khi cần (khi người dùng bấm). createAudio chỉ
  // được gọi bên trong playText sau tương tác, nên không có Audio nào tạo ở mount.
  const ensureEnv = useCallback(async (): Promise<AudioEnv> => {
    if (envRef.current) return envRef.current;
    if (!manifestRef.current) {
      manifestRef.current = await getAudioManifest();
    }
    const env: AudioEnv = {
      manifest: manifestRef.current,
      createAudio: (src: string) => new Audio(src),
      speechEnv: getBrowserSpeechEnv(),
      now: () => Date.now(),
    };
    envRef.current = env;
    return env;
  }, []);

  const handlePlay = useCallback(async () => {
    // Giữ <button> gốc (không chặn default) nên Enter/Space kích hoạt tự nhiên (R6.2).
    setStatus("playing");
    try {
      const env = await ensureEnv();
      // playText tự stopCurrent trước khi phát mới (R6.3 — tái kích hoạt khi
      // đang phát sẽ dừng cái cũ và bắt đầu cái mới).
      const outcome = await playText(env, text);
      if (!mountedRef.current) return;
      if (outcome === "unavailable") {
        // Cả tệp lẫn Web Speech đều không được → disable + thông báo cố định (R3.4, R6.6).
        setStatus("unavailable");
        onUnavailable?.();
      } else {
        // played-file | fallback-spoken → về idle (bỏ chỉ báo đang phát).
        setStatus("idle");
      }
    } catch {
      // Lỗi bất ngờ sau khi bấm → error, GIỮ nút kích hoạt lại được (R6.7).
      if (mountedRef.current) setStatus("error");
    }
  }, [text, ensureEnv, onUnavailable]);

  const playing = status === "playing";
  const unavailable = status === "unavailable";
  // Có label hiển thị thì tên truy cập trùng label (label-in-name, WCAG 2.5.3);
  // không có thì giữ tên mô tả mặc định, chữ hiển thị là "Nghe".
  const ariaLabel = label ?? "Nghe phát âm tiếng Anh";
  // lang chỉ áp dụng khi có label tùy chỉnh; label mặc định là tiếng Việt.
  const nameLang = label !== undefined ? labelLang : undefined;

  return (
    <div
      className={`flex flex-col gap-1 ${
        variant === "round" ? "items-center" : variant === "small" ? "items-start" : ""
      }`}
    >
      {variant === "round" ? (
        // Nút tròn lớn ≥72px cạnh đề bài (thiết kế màn làm bài).
        <button
          type="button"
          onClick={handlePlay}
          disabled={unavailable}
          aria-busy={playing}
          aria-label={ariaLabel}
          lang={nameLang}
          className="eg-press min-w-11 min-h-11 flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full bg-garden-deep text-white shadow-press hover:bg-[#075a39] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            {playing ? "🔈" : "🔊"}
          </span>
          <span className="text-sm font-black" lang={nameLang}>
            {label ?? "Nghe"}
          </span>
        </button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          onClick={handlePlay}
          disabled={unavailable}
          aria-busy={playing}
          aria-label={ariaLabel}
          lang={nameLang}
          className={`min-w-11 min-h-11 ${variant === "small" ? "!min-h-[44px] px-4 py-1.5 text-base" : ""}`}
        >
          <span aria-hidden="true">{playing ? "🔈" : "🔊"}</span>{" "}
          {nameLang ? <span lang={nameLang}>{label}</span> : (label ?? "Nghe")}
        </Button>
      )}
      {/* Vùng role="status" luôn hiện diện cho trình đọc màn hình (R6.6, R6.7). */}
      <p className="text-base text-garden-soil" role="status">
        {unavailable
          ? UNAVAILABLE_MESSAGE
          : status === "error"
            ? ERROR_MESSAGE
            : ""}
      </p>
    </div>
  );
}
