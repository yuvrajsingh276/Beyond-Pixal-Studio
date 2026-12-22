import Image from "next/image";

// Already-sized YouTube CDN assets and local data URLs need no server transformations.
export function StudioImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  return <Image src={src} width={640} height={360} alt={alt} loading="lazy"
    decoding="async" unoptimized className={className} />;
}
