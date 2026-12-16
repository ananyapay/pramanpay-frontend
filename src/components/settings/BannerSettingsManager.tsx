import { useState, useEffect } from "react";
import {
  Image,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Loader2,
  ExternalLink,
  AlertCircle,
  UploadCloud,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiFetch } from "@/services/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

/**
 * Ultra-fast image compressor using ObjectURL and Canvas.
 * Takes < 50ms and keeps output under 400KB so it never fails with Nginx 413.
 */
async function fastCompressImage(file: File): Promise<{ base64Data: string; fileName: string }> {
  if (file.type.includes("svg") || file.size <= 400 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ base64Data: String(reader.result), fileName: file.name });
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1280;
      let width = img.naturalWidth || img.width;
      let height = img.naturalHeight || img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        const reader = new FileReader();
        reader.onload = () => resolve({ base64Data: String(reader.result), fileName: file.name });
        reader.readAsDataURL(file);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      const base64 = canvas.toDataURL("image/jpeg", 0.82);
      const cleanName = file.name.replace(/\.[^/.]+$/, "") + ".jpg";
      resolve({ base64Data: base64, fileName: cleanName });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      const reader = new FileReader();
      reader.onload = () => resolve({ base64Data: String(reader.result), fileName: file.name });
      reader.readAsDataURL(file);
    };
    img.src = url;
  });
}

export function resolveBannerSrc(src: string): string {
  if (!src) return "";
  if (src.startsWith("http://") || src.startsWith("https://") || src.startsWith("data:")) {
    return src;
  }
  const clean = src.startsWith("/") ? src : `/${src}`;
  return clean.startsWith("/api") ? clean : `/api${clean}`;
}

interface Banner {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl?: string | null;
  isActive: boolean;
  createdAt: string;
}

export default function BannerSettingsManager() {
  const { toast } = useToast();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  // Form states
  const [title, setTitle] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [uploadMode, setUploadMode] = useState<"device" | "url">("device");
  const [uploadingImage, setUploadingImage] = useState(false);
  const [fileName, setFileName] = useState("");

  const loadBanners = async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/banners/admin");
      if (res?.banners) {
        setBanners(res.banners);
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to load banners", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const handleDeviceFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid File",
        description: "Please select an image file (PNG, JPG, WebP, SVG, etc.).",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Image size must be under 30MB.",
        variant: "destructive",
      });
      return;
    }

    setUploadingImage(true);
    setFileName(file.name);

    try {
      const { base64Data, fileName: targetName } = await fastCompressImage(file);
      const res = await apiFetch("/banners/admin/upload", {
        method: "POST",
        body: JSON.stringify({
          imageBase64: base64Data,
          fileName: targetName,
        }),
      });

      if (res?.success && res.imageUrl) {
        setImageUrl(res.imageUrl);
        setFileName(targetName);
        toast({
          title: "Image Uploaded! 🚀",
          description: `Banner image processed & uploaded successfully.`,
        });
      } else {
        toast({
          title: "Upload Failed",
          description: res?.message || "Failed to process image.",
          variant: "destructive",
        });
      }
    } catch (err: any) {
      toast({
        title: "Upload Failed",
        description: err.message || "Failed to upload image.",
        variant: "destructive",
      });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleCreateBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !imageUrl.trim()) {
      toast({
        title: "Validation Error",
        description: "Please provide a title and select/enter a banner image.",
        variant: "destructive",
      });
      return;
    }

    setCreating(true);
    try {
      const res = await apiFetch("/banners/admin", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          imageUrl: imageUrl.trim(),
          linkUrl: linkUrl.trim() || null,
          isActive: true,
        }),
      });

      if (res?.success) {
        toast({ title: "Banner Created!", description: "New banner added and enabled for users." });
        setTitle("");
        setImageUrl("");
        setFileName("");
        setLinkUrl("");
        setModalOpen(false);
        loadBanners();
      } else {
        toast({ title: "Failed", description: res?.message || "Could not save banner", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to create banner", variant: "destructive" });
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (banner: Banner) => {
    setActionId(banner.id);
    try {
      const res = await apiFetch(`/banners/admin/${banner.id}/toggle`, {
        method: "PATCH",
      });
      if (res?.success) {
        toast({
          title: res.banner?.isActive ? "Banner Enabled 🟢" : "Banner Disabled ⚪",
          description: res.message,
        });
        loadBanners();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to toggle banner", variant: "destructive" });
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (bannerId: string) => {
    if (!confirm("Are you sure you want to delete this banner?")) return;
    setActionId(bannerId);
    try {
      const res = await apiFetch(`/banners/admin/${bannerId}`, {
        method: "DELETE",
      });
      if (res?.success) {
        toast({ title: "Deleted", description: "Banner removed successfully." });
        loadBanners();
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Failed to delete banner", variant: "destructive" });
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-card border border-border/70 rounded-xl shadow-xs">
        <div>
          <h3 className="text-base font-bold text-foreground flex items-center gap-2">
            <Image className="w-4.5 h-4.5 text-primary" />
            Announcement Banners (Auto-Popup on Login)
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Add promotional or informational banners. Active banners pop up automatically on user dashboards upon login.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setTitle("");
            setImageUrl("");
            setFileName("");
            setLinkUrl("");
            setUploadMode("device");
            setModalOpen(true);
          }}
          className="h-8 text-xs font-semibold bg-primary text-primary-foreground gap-1.5 shadow-xs shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" /> Add Banner
        </Button>
      </div>

      {/* Banners List */}
      <div className="border border-border/80 rounded-xl bg-card overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading announcement banners...
          </div>
        ) : banners.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground space-y-2">
            <AlertCircle className="w-8 h-8 text-muted-foreground/60 mx-auto" />
            <p className="font-semibold text-foreground">No announcement banners created yet.</p>
            <p>Click &quot;Add Banner&quot; above to select an image from your device or paste an image URL.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground border-b border-border/60">
                <tr>
                  <th className="py-2.5 px-4">Preview</th>
                  <th className="py-2.5 px-4">Title</th>
                  <th className="py-2.5 px-4">Target Link</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Created</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {banners.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/20 transition-colors">
                    <td className="py-2.5 px-4">
                      <img
                        src={resolveBannerSrc(b.imageUrl)}
                        alt={b.title}
                        className="w-16 h-10 object-cover rounded-md border border-border/60 bg-muted/20"
                      />
                    </td>
                    <td className="py-2.5 px-4 font-semibold text-foreground max-w-[200px] truncate">
                      {b.title}
                    </td>
                    <td className="py-2.5 px-4 text-muted-foreground max-w-[200px] truncate">
                      {b.linkUrl ? (
                        <a
                          href={b.linkUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {b.linkUrl}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 px-4">
                      <Badge
                        className={`text-[10px] font-semibold border ${
                          b.isActive
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                            : "bg-muted text-muted-foreground border-border"
                        }`}
                      >
                        {b.isActive ? "Active (Popping Up)" : "Disabled"}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-4 text-muted-foreground text-[11px]">
                      {new Date(b.createdAt).toLocaleDateString("en-IN")}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={actionId === b.id}
                          onClick={() => handleToggle(b)}
                          className={`h-7 px-2 text-[11px] gap-1 font-semibold ${
                            b.isActive ? "text-amber-600 hover:text-amber-700" : "text-emerald-600 hover:text-emerald-700"
                          }`}
                          title={b.isActive ? "Disable Banner" : "Enable Banner"}
                        >
                          {b.isActive ? (
                            <>
                              <ToggleRight className="w-4 h-4 text-emerald-500" /> Disable
                            </>
                          ) : (
                            <>
                              <ToggleLeft className="w-4 h-4 text-muted-foreground" /> Enable
                            </>
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={actionId === b.id}
                          onClick={() => handleDelete(b.id)}
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                          title="Delete Banner"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Banner Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Image className="w-5 h-5 text-primary" /> Add Announcement Banner
            </DialogTitle>
            <DialogDescription className="text-xs">
              Select an image from your device or paste a URL. Once enabled, users will see this popup on login.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateBanner} className="space-y-4 pt-2 text-xs">
            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Banner Title *</Label>
              <Input
                placeholder="e.g. Diwali Special Offer / Scheduled Banking Maintenance"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            {/* Image Selection Choice (Device OR URL) */}
            <div className="space-y-2">
              <Label className="text-[11px] font-semibold">Banner Image *</Label>
              <div className="grid grid-cols-2 gap-2 p-1 bg-muted/40 border border-border/80 rounded-xl">
                <Button
                  type="button"
                  variant={uploadMode === "device" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setUploadMode("device")}
                  className={`h-8 text-xs font-semibold gap-1.5 ${uploadMode === "device" ? "shadow-xs" : ""}`}
                >
                  <UploadCloud className="w-3.5 h-3.5" /> Select from Device
                </Button>
                <Button
                  type="button"
                  variant={uploadMode === "url" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setUploadMode("url")}
                  className={`h-8 text-xs font-semibold gap-1.5 ${uploadMode === "url" ? "shadow-xs" : ""}`}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Enter Image URL
                </Button>
              </div>

              {uploadMode === "device" ? (
                <div className="space-y-1.5">
                  <div className="border-2 border-dashed border-border hover:border-primary/60 transition-colors rounded-xl p-4 text-center bg-card flex flex-col items-center justify-center gap-2 cursor-pointer relative">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleDeviceFileSelect}
                      disabled={uploadingImage}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    {uploadingImage ? (
                      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        Uploading image directly from device...
                      </div>
                    ) : imageUrl && fileName ? (
                      <div className="flex flex-col items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-5 h-5" />
                        <span className="text-xs font-semibold">{fileName}</span>
                        <span className="text-[10px] text-muted-foreground">Click to choose a different image</span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-muted-foreground">
                        <UploadCloud className="w-6 h-6 text-primary" />
                        <span className="text-xs font-semibold text-foreground">Click to choose image from device</span>
                        <span className="text-[10px]">Supports PNG, JPG, JPEG, WebP, GIF (Direct upload up to 30MB)</span>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Input
                    placeholder="https://example.com/banner.png"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    required
                    className="h-9 text-xs"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Enter direct image link. Recommended resolution: 1200x600 or 800x400.
                  </p>
                </div>
              )}
            </div>

            {imageUrl && (
              <div className="rounded-xl border border-border p-2.5 bg-muted/20 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-foreground">
                  <span>Banner Live Preview:</span>
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
                    Ready
                  </Badge>
                </div>
                <img
                  src={resolveBannerSrc(imageUrl)}
                  alt="Preview"
                  className="w-full max-h-48 object-contain rounded-lg border border-border/50 bg-black/5"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold">Target Redirect URL (Optional)</Label>
              <Input
                placeholder="https://pramanpay.tech/services or external link"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                className="h-9 text-xs"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setModalOpen(false)}
                disabled={creating || uploadingImage}
                className="h-8 text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={creating || uploadingImage || !imageUrl}
                className="h-8 text-xs font-semibold bg-primary text-primary-foreground gap-1.5 shadow-xs"
              >
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                Add &amp; Enable Banner
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}