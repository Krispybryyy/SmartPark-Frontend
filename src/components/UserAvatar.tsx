import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export const isCustomAvatar = (avatar?: string | null): boolean =>
  Boolean(avatar && !avatar.includes("unsplash.com") && avatar.trim() !== "");

interface UserAvatarProps {
  src?: string | null;
  alt?: string;
  className?: string;
  svgClassName?: string;
  onClick?: () => void;
  title?: string;
}

/**
 * Renders a user's custom avatar or a Facebook-style default silhouette when
 * no custom profile photo is set (or if loading the image fails).
 */
export function UserAvatar({
  src,
  alt = "Profile",
  className,
  svgClassName,
  onClick,
  title,
}: UserAvatarProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (isCustomAvatar(src) && !hasError) {
    return (
      <img
        src={src!}
        alt={alt}
        title={title}
        onClick={onClick}
        onError={() => setHasError(true)}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      title={title}
      onClick={onClick}
      className={cn(
        "flex items-end justify-center overflow-hidden select-none bg-[#E4E6EB] dark:bg-slate-700 text-[#9CA3AF] dark:text-slate-400",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden="true"
        className={cn("w-[78%] h-[78%]", svgClassName)}
      >
        <circle cx="12" cy="8.5" r="4.2" />
        <path d="M4 21.5c0-4.2 3.6-7 8-7s8 2.8 8 7v.5H4v-.5z" />
      </svg>
    </div>
  );
}
