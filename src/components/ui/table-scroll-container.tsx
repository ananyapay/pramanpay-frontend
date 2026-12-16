import * as React from "react";
import { ChevronLeft, ChevronRight, ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TableScrollContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  stickyTop?: boolean;
  showNudgeButtons?: boolean;
}

export const TableScrollContainer = React.forwardRef<HTMLDivElement, TableScrollContainerProps>(
  ({ children, className, stickyTop = true, showNudgeButtons = true, ...props }, ref) => {
    const topBarRef = React.useRef<HTMLDivElement>(null);
    const bottomContainerRef = React.useRef<HTMLDivElement>(null);
    const [scrollWidth, setScrollWidth] = React.useState(0);
    const [hasOverflow, setHasOverflow] = React.useState(false);
    const [canScrollLeft, setCanScrollLeft] = React.useState(false);
    const [canScrollRight, setCanScrollRight] = React.useState(false);
    const isSyncing = React.useRef(false);

    React.useImperativeHandle(ref, () => bottomContainerRef.current as HTMLDivElement);

    const updateMetrics = React.useCallback(() => {
      const el = bottomContainerRef.current;
      if (!el) return;
      const sw = el.scrollWidth;
      const cw = el.clientWidth;
      const sl = el.scrollLeft;

      setScrollWidth(sw);
      const overflow = sw > cw + 4;
      setHasOverflow(overflow);
      setCanScrollLeft(sl > 4);
      setCanScrollRight(sl < sw - cw - 4);

      if (topBarRef.current && Math.abs(topBarRef.current.scrollLeft - sl) > 2) {
        topBarRef.current.scrollLeft = sl;
      }
    }, []);

    React.useEffect(() => {
      updateMetrics();
      const el = bottomContainerRef.current;
      if (!el) return;

      const handleResize = () => updateMetrics();
      window.addEventListener("resize", handleResize);

      let observer: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        observer = new ResizeObserver(() => updateMetrics());
        observer.observe(el);
        if (el.firstElementChild) {
          observer.observe(el.firstElementChild);
        }
      }

      const timer = setTimeout(updateMetrics, 150);

      return () => {
        window.removeEventListener("resize", handleResize);
        if (observer) observer.disconnect();
        clearTimeout(timer);
      };
    }, [updateMetrics, children]);

    const handleTopScroll = () => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      if (topBarRef.current && bottomContainerRef.current) {
        bottomContainerRef.current.scrollLeft = topBarRef.current.scrollLeft;
      }
      updateMetrics();
      requestAnimationFrame(() => {
        isSyncing.current = false;
      });
    };

    const handleBottomScroll = () => {
      if (isSyncing.current) return;
      isSyncing.current = true;
      if (topBarRef.current && bottomContainerRef.current) {
        topBarRef.current.scrollLeft = bottomContainerRef.current.scrollLeft;
      }
      updateMetrics();
      requestAnimationFrame(() => {
        isSyncing.current = false;
      });
    };

    const scrollByAmount = (delta: number) => {
      const el = bottomContainerRef.current;
      if (!el) return;
      el.scrollBy({ left: delta, behavior: "smooth" });
    };

    return (
      <div className="relative w-full max-w-full min-w-0 overflow-hidden group/table-scroll" {...props}>
        {hasOverflow && (
          <div
            className={cn(
              "z-20 w-full flex items-center gap-2 px-2.5 py-1.5 bg-muted/70 dark:bg-muted/40 backdrop-blur-md border border-b-0 border-border/80 rounded-t-lg transition-all select-none",
              stickyTop && "sticky top-0"
            )}
          >
            {showNudgeButtons && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollByAmount(-280)}
                  disabled={!canScrollLeft}
                  title="Scroll table left"
                  aria-label="Scroll left"
                  className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors shadow-xs"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollByAmount(280)}
                  disabled={!canScrollRight}
                  title="Scroll table right"
                  aria-label="Scroll right"
                  className="h-6 w-6 inline-flex items-center justify-center rounded-md border border-border bg-background hover:bg-muted text-foreground disabled:opacity-30 disabled:pointer-events-none transition-colors shadow-xs"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider pl-1">
                  <ArrowLeftRight className="w-3 h-3 text-primary" />
                  <span>Top Scroll</span>
                </span>
              </div>
            )}

            {/* Synchronized Top Scroll Track */}
            <div
              ref={topBarRef}
              onScroll={handleTopScroll}
              className="flex-1 overflow-x-auto overflow-y-hidden h-3.5 cursor-ew-resize top-scrollbar-track"
              title="Drag or scroll horizontally at the top"
            >
              <div style={{ width: `${scrollWidth}px`, height: "1px" }} />
            </div>
          </div>
        )}

        {/* Main Table Scroll Container */}
        <div
          ref={bottomContainerRef}
          onScroll={handleBottomScroll}
          className={cn("overflow-x-auto w-full", hasOverflow && "rounded-b-lg", className)}
        >
          {children}
        </div>
      </div>
    );
  }
);

TableScrollContainer.displayName = "TableScrollContainer";
