import { useEffect } from "react";

export default function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title.includes("PramanPay") ? title : `PramanPay | ${title}`;

    // Ensure browser tab / titlebar displays the PramanPay logo favicon
    const updateFavicon = () => {
      let link = document.querySelector("link[rel*='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement("link");
        link.rel = "shortcut icon";
        document.head.appendChild(link);
      }
      link.type = "image/png";
      link.href = "/pramanpay-logo.png?v=2";
    };

    updateFavicon();
  }, [title]);
}
