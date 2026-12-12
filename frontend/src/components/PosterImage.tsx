import { useState } from 'react'

interface PosterImageProps {
  src: string
  className?: string
}

/**
 * An event photograph. It is decoration (the event's name is always written nearby), so it has no
 * alt text. The grey block behind it shows while it loads or if it cannot be loaded.
 */
export function PosterImage({ src, className = '' }: PosterImageProps) {
  const [loaded, setLoaded] = useState(false)

  return (
    <div className={`overflow-hidden bg-line ${className}`}>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={`size-full object-cover transition duration-500 group-hover:scale-105 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  )
}
