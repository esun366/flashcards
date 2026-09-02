export interface CardFaceProps {
  text: string
  image?: string
  label?: string
}

function sizeClass(text: string): string {
  if (text.length > 240) return 'face-text-xs'
  if (text.length > 120) return 'face-text-sm'
  if (text.length > 40) return 'face-text-md'
  return 'face-text-lg'
}

/** Renders one side of a card: optional image plus text, scaled to fit. */
export function CardFace({ text, image, label }: CardFaceProps) {
  return (
    <div className="card-face-content">
      {label && <span className="face-label">{label}</span>}
      {image && <img className="face-image" src={image} alt="" />}
      <p className={`face-text ${sizeClass(text)}`}>{text || <span className="muted">(blank)</span>}</p>
    </div>
  )
}
