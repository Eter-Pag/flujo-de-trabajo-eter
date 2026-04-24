import { cn } from "@/lib/utils";
import type { Platform, VideoStatus } from "../../../drizzle/schema";

const PLATFORM_LABELS: Record<Platform, string> = {
  facebook: "Facebook",
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
};

const PLATFORM_COLORS: Record<Platform, string> = {
  facebook: "bg-[oklch(0.45_0.18_265)] text-white",
  youtube: "bg-[oklch(0.50_0.22_25)] text-white",
  instagram: "bg-[oklch(0.48_0.18_320)] text-white",
  tiktok: "bg-[oklch(0.22_0.01_260)] text-white border border-[oklch(0.30_0.01_260)]",
};

const STATUS_COLORS: Record<VideoStatus, string> = {
  programado: "bg-[oklch(0.25_0.10_265)] text-[oklch(0.78_0.15_265)] border border-[oklch(0.35_0.12_265)]",
  publicado:  "bg-[oklch(0.22_0.10_160)] text-[oklch(0.72_0.18_160)] border border-[oklch(0.32_0.12_160)]",
  pendiente:  "bg-[oklch(0.24_0.10_45)]  text-[oklch(0.78_0.18_45)]  border border-[oklch(0.34_0.12_45)]",
};

const STATUS_LABELS: Record<VideoStatus, string> = {
  programado: "Programado",
  publicado: "Publicado",
  pendiente: "Pendiente",
};

interface PlatformBadgeProps {
  platform: Platform;
  size?: "sm" | "md";
  className?: string;
}

export function PlatformBadge({ platform, size = "sm", className }: PlatformBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium tracking-wide",
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs",
        PLATFORM_COLORS[platform],
        className
      )}
    >
      {PLATFORM_LABELS[platform]}
    </span>
  );
}

interface StatusBadgeProps {
  status: VideoStatus;
  size?: "sm" | "md";
  className?: string;
}

export function StatusBadge({ status, size = "sm", className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium tracking-wide",
        size === "sm" ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-xs",
        STATUS_COLORS[status],
        className
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export { PLATFORM_LABELS, STATUS_LABELS, PLATFORM_COLORS };
