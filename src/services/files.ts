import { apiFetch } from "@/services/api";

const BACKEND_URL =
  import.meta.env.VITE_BACKEND_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:4000");

export async function uploadFileToBackend(file: File, folder: string) {
  const bytes = await file.arrayBuffer();
  const binary = new Uint8Array(bytes);
  let str = "";
  for (let i = 0; i < binary.length; i += 1) {
    str += String.fromCharCode(binary[i]);
  }
  const contentBase64 = btoa(str);

  return apiFetch("/files/upload", {
    method: "POST",
    body: JSON.stringify({
      folder,
      filename: file.name,
      mimeType: file.type,
      contentBase64,
    }),
  });
}

export function toFileUrl(filePath?: string | null) {
  if (!filePath) return null;
  if (/^(https?:|data:|blob:)/i.test(filePath)) return filePath;
  if (filePath.startsWith("/api/")) return filePath;
  const normalized = filePath.startsWith("/") ? filePath.slice(1) : filePath;
  const base = BACKEND_URL.replace(/\/+$/, "");
  if (base === "/api" || base.endsWith("/api")) {
    return `${base}/${normalized}`;
  }
  return `${base}/${normalized}`;
}

export function resolveQrImageSrc(imageUrl: string | null | undefined, qrCode: string): string {
  if (!imageUrl || imageUrl.startsWith("/api/qr/image/")) {
    return `/api/qr/image/${encodeURIComponent(qrCode)}`;
  }
  return toFileUrl(imageUrl) || `/api/qr/image/${encodeURIComponent(qrCode)}`;
}
