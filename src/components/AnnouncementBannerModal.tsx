import { useState, useEffect } from "react";
import { X, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { apiFetch } from "@/services/api";
import { resolveBannerSrc } from "@/components/settings/BannerSettingsManager";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";

interface Banner {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string | null;
  isActive: boolean;
}

const BANNER_HIDE_KEY = "pramanpay_banner_hidden_date";

export default function AnnouncementBannerModal() {
  const [activeBanners, setActiveBanners] = useState<Banner[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  useEffect(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    try {
      if (localStorage.getItem(BANNER_HIDE_KEY) === todayStr) {
        return;
      }
    } catch {}

    const fetchActiveBanners = async () => {
      try {
        const res = await apiFetch("/banners/active");
        if (res?.banners && Array.isArray(res.banners) && res.banners.length > 0) {
          setActiveBanners(res.banners);
          setCurrentIndex(0);
          setOpen(true);
        }
      } catch (err) {
        // Silently skip if network or endpoint temporarily unavailable
      }
    };

    fetchActiveBanners();
  }, []);

  if (!open || activeBanners.length === 0) return null;

  const currentBanner = activeBanners[currentIndex];
  if (!currentBanner) return null;

  const handleNextOrClose = () => {
    if (currentIndex + 1 < activeBanners.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setOpen(false);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return;
    const touchEndX = e.changedTouches[0].clientX;
    const diff = touchStartX - touchEndX;
    if (diff > 45) {
      // Swiped left -> Next banner
      handleNextOrClose();
    } else if (diff < -45 && currentIndex > 0) {
      // Swiped right -> Previous banner
      handlePrev();
    }
    setTouchStartX(null);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          handleNextOrClose();
        }
      }}
    >
      <DialogContent
        className="max-w-lg p-0 overflow-hidden bg-card border-border/80 shadow-2xl rounded-2xl sm:rounded-2xl select-none [&>button:last-child]:hidden"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <DialogTitle className="sr-only">{currentBanner.title || "Announcement Banner"}</DialogTitle>

        {/* Clean Top Header Bar so Close X never overlaps banner image text */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-card border-b border-border/70">
          <span className="text-xs font-bold text-foreground truncate">
            {currentBanner.title || "PramanPay Announcement"}
          </span>
          <button
            type="button"
            onClick={handleNextOrClose}
            className="rounded-full bg-muted hover:bg-muted/80 text-foreground p-1.5 transition-all focus:outline-none cursor-pointer shrink-0"
            title={currentIndex + 1 < activeBanners.length ? "Next banner" : "Close"}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Left Arrow for previous banner (if not first) */}
        {activeBanners.length > 1 && currentIndex > 0 && (
          <button
            type="button"
            onClick={handlePrev}
            className="absolute left-3 top-1/2 -translate-y-1/2 z-50 rounded-full bg-black/50 hover:bg-black/75 text-white p-1.5 transition-all shadow-md cursor-pointer"
            title="Previous banner"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        {/* Right Arrow for next banner */}
        {activeBanners.length > 1 && currentIndex + 1 < activeBanners.length && (
          <button
            type="button"
            onClick={handleNextOrClose}
            className="absolute right-3 top-1/2 -translate-y-1/2 z-50 rounded-full bg-black/50 hover:bg-black/75 text-white p-1.5 transition-all shadow-md cursor-pointer"
            title="Next banner"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}

        {/* Banner Image & Link */}
        <div className="relative group">
          {currentBanner.linkUrl ? (
            <a
              href={currentBanner.linkUrl}
              target="_blank"
              rel="noreferrer"
              className="block cursor-pointer"
            >
              <img
                src={resolveBannerSrc(currentBanner.imageUrl)}
                alt={currentBanner.title}
                className="w-full max-h-[70vh] sm:max-h-[500px] object-contain bg-black/5 rounded-t-2xl"
              />
            </a>
          ) : (
            <div onClick={handleNextOrClose} className="cursor-pointer">
              <img
                src={resolveBannerSrc(currentBanner.imageUrl)}
                alt={currentBanner.title}
                className="w-full max-h-[70vh] sm:max-h-[500px] object-contain bg-black/5 rounded-t-2xl"
              />
            </div>
          )}

          {/* Footer Bar */}
          <div className="p-4 bg-card border-t border-border flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-foreground text-sm truncate">{currentBanner.title}</h3>
              {currentBanner.linkUrl && (
                <a
                  href={currentBanner.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1 mt-0.5"
                >
                  Click to learn more <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="flex items-center gap-2">
              {activeBanners.length > 1 && (
                <div className="flex items-center gap-1 mr-2">
                  {activeBanners.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === currentIndex ? "w-4 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
                      }`}
                      title={`Go to banner ${idx + 1}`}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.setItem(BANNER_HIDE_KEY, new Date().toISOString().slice(0, 10));
                  } catch {}
                  setOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-all cursor-pointer"
              >
                Don&apos;t show again today
              </button>
              <button
                type="button"
                onClick={handleNextOrClose}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-xs cursor-pointer"
              >
                {currentIndex + 1 < activeBanners.length ? "Next" : "Done"}
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
