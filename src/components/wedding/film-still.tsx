"use client";

import { useState } from "react";
import { PhotoPlaceholder } from "@/components/photo-placeholder";

export function FilmStill({
  videoId,
  title,
  className,
}: {
  videoId: string;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <PhotoPlaceholder label={`Film still placeholder · ${title}`} className={className} />;
  }
  return (
    <span className={className}>
      {/* Public YouTube still. next/image cannot swap in the labeled placeholder on error. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
        alt=""
        className="h-full w-full object-cover"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
