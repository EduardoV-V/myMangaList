import { useState } from "react";

/** Foto ou banner vindos de outro site: sem Referer e, se falhar, não mostra nada quebrado. */
export default function ProfileImage({ src, alt, className = "", fallback = null }) {
  const [failed, setFailed] = useState(null);
  if (!src || failed === src) return fallback;
  return <img src={src} alt={alt} referrerPolicy="no-referrer" className={className} onError={() => setFailed(src)} />;
}
