import { safeMedia, isVideo } from './utils.js';

// Project image, GIF or short video (muted, looping, like a GIF).
export function Media({ src, alt, className = '', thumb }) {
  const url = safeMedia(src);
  if (!url) return null;
  return (
    <div className={`media ${className}`}>
      {isVideo(url)
        ? <video src={url} muted loop playsInline autoPlay={!thumb} preload="metadata" aria-label={alt}
            onMouseEnter={thumb ? (e) => e.currentTarget.play() : undefined}
            onMouseLeave={thumb ? (e) => e.currentTarget.pause() : undefined} />
        : <img src={url} alt={alt} loading="lazy" decoding="async" />}
    </div>
  );
}
