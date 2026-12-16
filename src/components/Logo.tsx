import React from "react";
import { cn } from "@/lib/utils";

interface LogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  className?: string;
  textClassName?: string;
  imgClassName?: string;
  variant?: "light" | "dark" | "default";
}

const sizeConfig = {
  sm: { img: "h-7 w-7", text: "text-lg", sub: "text-[9px]" },
  md: { img: "h-9 w-9", text: "text-xl", sub: "text-[10px]" },
  lg: { img: "h-12 w-12", text: "text-2xl", sub: "text-xs" },
  xl: { img: "h-16 w-16", text: "text-3xl", sub: "text-sm" },
};

export const Logo: React.FC<LogoProps> = ({
  size = "md",
  showText = true,
  className,
  textClassName,
  imgClassName,
}) => {
  const cfg = sizeConfig[size];

  return (
    <div className={cn("inline-flex items-center gap-2.5 shrink-0", className)}>
      <img
        src="/pramanpay-logo.png"
        alt="PramanPay Logo"
        className={cn("object-contain rounded-lg drop-shadow-sm", cfg.img, imgClassName)}
      />
      {showText && (
        <div className="flex flex-col leading-none">
          <span className={cn("font-extrabold tracking-tight text-foreground", cfg.text, textClassName)}>
            PramanPay
          </span>
          <span className={cn("font-semibold text-primary uppercase tracking-widest mt-0.5", cfg.sub)}>
            Digital Payments
          </span>
        </div>
      )}
    </div>
  );
};

export default Logo;
