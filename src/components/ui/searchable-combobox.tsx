import * as React from "react";
import { useState, useMemo, useRef, useEffect } from "react";
import { Check, ChevronsUpDown, Search, X, Sparkles, Building2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  code?: string;
  badge?: string;
  sublabel?: string;
  searchTerms?: string[];
  icon?: React.ReactNode;
}

export interface ComboboxSuggestion {
  value: string;
  label: string;
  shortName?: string;
}

interface SearchableComboboxProps {
  options: ComboboxOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  suggestions?: ComboboxSuggestion[];
  suggestionsTitle?: string;
  className?: string;
  triggerClassName?: string;
  disabled?: boolean;
  prefixIcon?: React.ReactNode;
}

export function SearchableCombobox({
  options,
  value,
  onChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  suggestions,
  suggestionsTitle = "Quick Suggestions",
  className,
  triggerClassName,
  disabled = false,
  prefixIcon,
}: SearchableComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      setQuery("");
    }
  }, [open]);

  // Selected item
  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value).toLowerCase() === String(value).toLowerCase()),
    [options, value]
  );

  // Filtered options based on query
  const filteredOptions = useMemo(() => {
    if (!query.trim()) return options;
    const q = query.toLowerCase().trim();
    return options.filter((opt) => {
      const label = String(opt?.label || "").toLowerCase();
      const valueStr = String(opt?.value || "").toLowerCase();
      const codeStr = String(opt?.code || "").toLowerCase();
      const sublabelStr = String(opt?.sublabel || "").toLowerCase();
      const badgeStr = String(opt?.badge || "").toLowerCase();
      if (label.includes(q)) return true;
      if (valueStr.includes(q)) return true;
      if (codeStr.includes(q)) return true;
      if (sublabelStr.includes(q)) return true;
      if (badgeStr.includes(q)) return true;
      if (opt.searchTerms && opt.searchTerms.some((t) => t && String(t).toLowerCase().includes(q))) return true;
      return false;
    });
  }, [options, query]);

  const handleSelect = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            "w-full justify-between rounded-xl border border-border bg-secondary/40 px-3 py-2.5 text-left text-sm font-normal text-foreground shadow-sm transition-all hover:bg-secondary/60 hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/40",
            !selectedOption && "text-muted-foreground",
            triggerClassName
          )}
        >
          <div className="flex items-center gap-2.5 truncate mr-2">
            {prefixIcon || <Building2 className="w-4 h-4 text-muted-foreground shrink-0" />}
            <span className="truncate">
              {selectedOption ? (
                <>
                  <span className="font-medium text-foreground">{selectedOption.label || selectedOption.value}</span>
                  {selectedOption.code && (
                    <span className="ml-1.5 text-xs text-muted-foreground">
                      (Code: {selectedOption.code})
                    </span>
                  )}
                </>
              ) : (
                placeholder
              )}
            </span>
          </div>
          <ChevronsUpDown className="w-4 h-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        className={cn(
          "w-[--radix-popover-trigger-width] min-w-[280px] max-w-[480px] p-0 rounded-xl shadow-xl border border-border/80 bg-popover/95 backdrop-blur-md overflow-hidden",
          className
        )}
      >
        {/* Search header */}
        <div className="flex items-center border-b border-border/60 px-3 py-2 bg-muted/20">
          <Search className="w-4 h-4 text-muted-foreground shrink-0 mr-2" />
          <Input
            ref={inputRef}
            type="text"
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0 placeholder:text-muted-foreground"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Suggestions pills (if provided) */}
        {suggestions && suggestions.length > 0 && !query && (
          <div className="p-2.5 border-b border-border/40 bg-muted/10">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>{suggestionsTitle}</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((sug) => {
                const sugVal = String(sug?.value ?? "");
                const isSelected = sugVal.toLowerCase() === String(value).toLowerCase();
                return (
                  <button
                    key={sugVal}
                    type="button"
                    onClick={() => handleSelect(sugVal)}
                    className={cn(
                      "px-2.5 py-1 text-xs rounded-lg border transition-all font-medium flex items-center gap-1",
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary shadow-xs"
                        : "bg-background/80 hover:bg-primary/10 hover:border-primary/40 border-border/70 text-foreground"
                    )}
                  >
                    <span>{sug.shortName || sug.label || sugVal}</span>
                    {isSelected && <Check className="w-3 h-3 ml-0.5" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Options list */}
        <div className="max-h-[260px] overflow-y-auto p-1.5 space-y-0.5 overscroll-contain">
          {filteredOptions.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              {emptyText}
            </div>
          ) : (
            filteredOptions.map((opt) => {
              const optVal = String(opt?.value ?? "");
              const optLabel = String(opt?.label ?? optVal ?? "");
              const isSelected = optVal.toLowerCase() === String(value).toLowerCase();
              return (
                <button
                  key={optVal}
                  type="button"
                  onClick={() => handleSelect(optVal)}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all text-left group",
                    isSelected
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-foreground hover:bg-muted/80 hover:text-foreground"
                  )}
                >
                  <div className="flex items-center gap-2.5 truncate mr-2">
                    {opt.icon || (
                      <div
                        className={cn(
                          "w-6 h-6 rounded-md flex items-center justify-center text-[10px] font-bold uppercase shrink-0 transition-colors",
                          isSelected
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground group-hover:bg-primary/20 group-hover:text-primary"
                        )}
                      >
                        {(optLabel || "--").slice(0, 2)}
                      </div>
                    )}
                    <div className="truncate">
                      <div className="truncate text-sm">{optLabel}</div>
                      {opt.sublabel && (
                        <div className="text-[11px] text-muted-foreground truncate">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 ml-2">
                    {opt.badge && (
                      <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                        {opt.badge}
                      </Badge>
                    )}
                    {opt.code && (
                      <span className="text-[11px] font-mono text-muted-foreground bg-muted/60 px-1.5 py-0.5 rounded">
                        #{opt.code}
                      </span>
                    )}
                    {isSelected && <Check className="w-4 h-4 text-primary ml-1" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div className="px-3 py-1.5 border-t border-border/40 bg-muted/20 text-[11px] text-muted-foreground flex justify-between items-center">
          <span>{filteredOptions.length} available</span>
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-primary hover:underline text-[11px]"
            >
              Reset filter
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
