import { useState } from "react";

/**
 * Capa vinda de outro site. Não envia o Referer (algumas lojas bloqueiam imagens
 * pedidas a partir de outro endereço, mas abrem em uma aba nova) e mostra um
 * aviso no lugar se a imagem não carregar.
 */
export default function CoverImage({ src, alt, className = "", ...rest }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src || failedSrc === src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} flex items-center justify-center bg-gray-700 text-gray-400 text-xs text-center p-2`}
        {...rest}
      >
        Capa indisponível
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailedSrc(src)}
      {...rest}
    />
  );
}
