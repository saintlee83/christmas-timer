"use client";

import { useRef, useState } from "react";
import { Send, X } from "lucide-react";

type Props = {
  active: boolean;
  onWish: () => void;
};

export function WishActions({ active, onWish }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("메리 크리스마스! 올해도 함께해 줘서 고마워.");
  const [link, setLink] = useState("");
  const [nativeShare, setNativeShare] = useState(false);
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(false);

  function open() {
    setLink(window.location.origin + window.location.pathname);
    setNativeShare(typeof navigator.share === "function");
    setStatus("");
    setManual(false);
    dialog.current?.showModal();
  }

  const text = message.trim();
  const content = [text, link].filter(Boolean).join("\n");

  async function share() {
    setStatus("");
    try {
      await navigator.share({ text, url: link });
      dialog.current?.close();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setStatus("공유 창을 열 수 없어요. 아래에서 복사해 주세요.");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(content);
      setStatus(text ? "메시지와 링크를 복사했어요." : "링크를 복사했어요.");
    } catch {
      setManual(true);
      setStatus("아래 내용을 선택해 직접 복사해 주세요.");
    }
  }

  return (
    <>
      <div className="wish-actions">
        <button onClick={onWish} aria-live="polite">
          {active ? "소원을 빌었어요" : "눌러서 소원을 빌어보세요"}
        </button>
        <button onClick={open} aria-haspopup="dialog">
          <Send size={15} strokeWidth={1.7} />메시지 공유
        </button>
      </div>
      <dialog ref={dialog} className="share-dialog" aria-labelledby="share-title">
        <header>
          <h2 id="share-title">크리스마스 메시지</h2>
          <button aria-label="닫기" onClick={() => dialog.current?.close()}><X size={20} /></button>
        </header>
        <textarea
          aria-label="공유할 메시지"
          placeholder="전하고 싶은 말을 적어보세요."
          rows={4}
          maxLength={500}
          value={message}
          onChange={event => {
            setMessage(event.target.value);
            setStatus("");
            setManual(false);
          }}
        />
        <p>{text ? "메시지와 함께 보낼 링크" : "공유할 링크"}</p>
        <p className="share-url">{link}</p>
        {link && ["localhost", "127.0.0.1", "[::1]"].includes(new URL(link).hostname) && (
          <p className="mt-2 text-xs text-amber-100">현재 링크는 이 기기에서만 열려요.</p>
        )}
        <p role="status">{status}</p>
        {manual && (
          <textarea aria-label="직접 복사할 내용" readOnly value={content} onFocus={event => event.target.select()} />
        )}
        <footer>
          <button onClick={copy}>{text ? "메시지와 링크 복사" : "링크 복사"}</button>
          {nativeShare && <button onClick={share}>공유하기</button>}
        </footer>
      </dialog>
    </>
  );
}
