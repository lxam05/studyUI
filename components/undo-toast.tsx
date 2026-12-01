"use client";
// The Undo toast: the "armed" face of React Bits' FuseButton on its own. The action
// has already happened, so the pill opens straight on Undo with its rim burning down.
// Undo (or Escape) runs it back; when the fuse burns out the toast goes away.
// Hovering with a mouse freezes the fuse until the pointer leaves.

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { HugeiconsIcon } from "@hugeicons/react";
import { Undo02Icon } from "@hugeicons/core-free-icons";
import "./undo-toast.css";

const OUTLINE = [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }];
const WINDOW = 5000;

export function undoToast(message: string, onUndo: () => void, opts: { description?: string } = {}) {
  toast.custom((id) => <UndoPill id={id} message={message} description={opts.description} onUndo={onUndo} />, {
    duration: Infinity, // the fuse decides when it goes
    unstyled: true,
  });
}

function UndoPill({ id, message, description, onUndo }: { id: string | number; message: string; description?: string; onUndo: () => void }) {
  const rimRef = useRef<SVGRectElement>(null);
  const undoRef = useRef<HTMLButtonElement>(null);
  const anim = useRef<Animation | null>(null);
  const pause = useRef({ hover: false, hidden: false });
  const done = useRef(false);

  const sync = () => {
    const a = anim.current;
    if (!a) return;
    if (pause.current.hover || pause.current.hidden) {
      if (a.playState === "running") a.pause();
    } else if (a.playState === "paused") a.play();
  };

  useEffect(() => {
    const el = rimRef.current;
    if (!el) return;
    const a = el.animate(OUTLINE, { duration: WINDOW, easing: "linear", fill: "forwards" });
    a.onfinish = () => {
      done.current = true;
      toast.dismiss(id);
    };
    anim.current = a;
    const onVisibility = () => {
      pause.current.hidden = document.hidden;
      sync();
    };
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      a.onfinish = null;
      a.cancel();
    };
  }, [id]);

  const undo = () => {
    if (done.current) return;
    done.current = true;
    anim.current?.pause();
    onUndo();
    toast.dismiss(id);
  };

  return (
    <div
      className="undo-pill"
      title={description}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        pause.current.hover = true;
        sync();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        pause.current.hover = false;
        sync();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          undo();
        }
      }}
    >
      <span className="undo-pill__msg" role="status" aria-live="polite">
        {message}
      </span>
      <button ref={undoRef} type="button" className="undo-pill__undo" aria-keyshortcuts="Escape" onClick={undo}>
        <span className="undo-pill__icon" aria-hidden="true">
          <HugeiconsIcon icon={Undo02Icon} size={14} strokeWidth={2} />
        </span>
        Undo
      </button>
      <svg className="undo-pill__rim" aria-hidden="true">
        <rect ref={rimRef} pathLength="1" />
      </svg>
    </div>
  );
}
