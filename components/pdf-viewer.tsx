"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

type PdfJs = typeof import("pdfjs-dist");
let pdfjsPromise: Promise<PdfJs> | null = null;
function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      return m;
    });
  }
  return pdfjsPromise;
}

export interface PdfViewerHandle {
  scrollToPage: (page: number, smooth?: boolean) => void;
}

interface Props {
  src: string;
  maxWidth?: number;
  onPage: (page: number) => void;
  onCount?: (n: number) => void;
  onSelect?: (text: string, rect: DOMRect | null) => void;
  initialPage?: number;
}

/** Continuous-scroll slide viewer. Pages render lazily near the viewport;
 *  every page reserves its box up front so nothing shifts as they load. */
export const PdfViewer = forwardRef<PdfViewerHandle, Props>(function PdfViewer(
  { src, maxWidth = 920, onPage, onCount, onSelect, initialPage },
  ref,
) {
  const scroller = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [ratio, setRatio] = useState(9 / 16);
  const [error, setError] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const pageEls = useRef<(HTMLDivElement | null)[]>([]);
  const onPageRef = useRef(onPage);
  onPageRef.current = onPage;

  useEffect(() => {
    let cancelled = false;
    let loaded: PDFDocumentProxy | null = null;
    setDoc(null);
    setError(null);
    loadPdfJs()
      .then((pdfjs) => pdfjs.getDocument({ url: src, isEvalSupported: false }).promise)
      .then(async (d) => {
        if (cancelled) return d.destroy();
        loaded = d;
        const p1 = await d.getPage(1);
        const vp = p1.getViewport({ scale: 1 });
        setRatio(vp.height / vp.width);
        setDoc(d);
        onCount?.(d.numPages);
      })
      .catch((e) => !cancelled && setError(String(e?.message ?? e)));
    return () => {
      cancelled = true;
      loaded?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // Fit width to the column.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.min(maxWidth, el.clientWidth - 48)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWidth]);

  // Which page is "current": the one crossing the upper-middle of the viewport.
  useEffect(() => {
    if (!doc || !scroller.current) return;
    const root = scroller.current;
    let raf = 0;
    const compute = () => {
      const mid = root.getBoundingClientRect().top + root.clientHeight * 0.4;
      let best = 1;
      for (let i = 0; i < pageEls.current.length; i++) {
        const el = pageEls.current[i];
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= mid) best = i + 1;
        else break;
      }
      onPageRef.current(best);
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(compute);
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    compute();
    return () => {
      root.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [doc]);

  useImperativeHandle(ref, () => ({
    scrollToPage(page, smooth = true) {
      const el = pageEls.current[page - 1];
      const root = scroller.current;
      if (!el || !root) return;
      // Long jumps are instant so we don't fly past (and "read") every page in between.
      const far = Math.abs(el.offsetTop - root.scrollTop) > root.clientHeight * 2.5;
      root.scrollTo({ top: el.offsetTop - 24, behavior: smooth && !far ? "smooth" : "auto" });
    },
  }));

  // Jump to the initial page once the document has laid out.
  const jumped = useRef<string | null>(null);
  useEffect(() => {
    if (!doc || !width || jumped.current === src) return;
    jumped.current = src;
    if (initialPage && initialPage > 1) {
      requestAnimationFrame(() => {
        const el = pageEls.current[initialPage - 1];
        if (el && scroller.current) scroller.current.scrollTop = el.offsetTop - 24;
      });
    }
  }, [doc, src, initialPage, width]);

  // Selection → "Ask Claude"
  useEffect(() => {
    if (!onSelect) return;
    const handler = () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? "";
      if (!text || !sel?.rangeCount || !scroller.current?.contains(sel.anchorNode)) return onSelect("", null);
      onSelect(text, sel.getRangeAt(0).getBoundingClientRect());
    };
    document.addEventListener("selectionchange", handler);
    return () => document.removeEventListener("selectionchange", handler);
  }, [onSelect]);

  const h = Math.round(width * ratio);
  return (
    <div ref={scroller} className="scroll-thin relative h-full overflow-y-auto">
      {error && <div className="mx-auto mt-24 max-w-sm text-center text-sm text-muted">Couldn’t open this PDF. {error}</div>}
      <div className="flex flex-col items-center gap-5 px-6 py-6">
        {doc && width
          ? Array.from({ length: doc.numPages }, (_, i) => (
              <PdfPage
                key={`${src}-${i}`}
                doc={doc}
                index={i + 1}
                width={width}
                height={h}
                root={scroller}
                ref={(el) => {
                  pageEls.current[i] = el;
                }}
              />
            ))
          : !error &&
            [0, 1].map((i) => <div key={i} className="skeleton w-full max-w-[920px] rounded-[10px]" style={{ aspectRatio: `1 / ${ratio}` }} />)}
      </div>
    </div>
  );
});

const PdfPage = forwardRef<
  HTMLDivElement,
  { doc: PDFDocumentProxy; index: number; width: number; height: number; root: React.RefObject<HTMLDivElement | null> }
>(function PdfPage({ doc, index, width, height, root }, ref) {
  const box = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const textLayer = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
      root: root.current,
      rootMargin: "1200px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (!canvas.current) return;
    if (!near) {
      // Free GPU/bitmap memory for pages far from view; the box keeps its size.
      canvas.current.width = 0;
      canvas.current.height = 0;
      textLayer.current?.replaceChildren();
      setReady(false);
      return;
    }
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    let tl: { cancel: () => void } | null = null;
    (async () => {
      const pdfjs = await loadPdfJs();
      const page = await doc.getPage(index);
      if (cancelled) return;
      const base = page.getViewport({ scale: 1 });
      const scale = width / base.width;
      const vp = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const c = canvas.current!;
      c.width = Math.floor(vp.width * dpr);
      c.height = Math.floor(vp.height * dpr);
      const ctx = c.getContext("2d")!;
      const rt = page.render({ canvasContext: ctx, viewport: vp, transform: [dpr, 0, 0, dpr, 0, 0] });
      task = rt;
      await rt.promise.catch(() => {});
      if (cancelled) return;
      setReady(true);
      const tlEl = textLayer.current;
      if (tlEl) {
        tlEl.replaceChildren();
        tlEl.style.setProperty("--scale-factor", String(scale));
        const layer = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: tlEl, viewport: vp });
        tl = layer;
        await layer.render().catch(() => {});
      }
    })();
    return () => {
      cancelled = true;
      task?.cancel();
      tl?.cancel();
    };
  }, [near, doc, index, width]);

  return (
    <div
      ref={(el) => {
        box.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      data-page={index}
      className="relative shrink-0 overflow-hidden rounded-[10px] border border-line bg-white shadow-[var(--shadow-2)]"
      style={{ width, height }}
    >
      {!ready && <div className="skeleton absolute inset-0" />}
      <canvas
        ref={canvas}
        className="absolute inset-0 transition-opacity duration-150"
        style={{ width, height, opacity: ready ? 1 : 0 }}
      />
      <div ref={textLayer} className="textLayer" />
      <div className="label pointer-events-none absolute bottom-2 right-3 z-[3] rounded bg-white/80 px-1.5 py-0.5 text-[10px] !text-[#898683] backdrop-blur">
        {index}
      </div>
    </div>
  );
});
