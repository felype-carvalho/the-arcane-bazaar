import { useState } from 'react'
import { UserRound } from 'lucide-react'

export function MerchantPortrait({ photo, alt, className }: { photo: string; alt: string; className: string }) {
    const [failedPhoto, setFailedPhoto] = useState<string>()
    return photo && failedPhoto !== photo
        ? <img src={photo} alt={alt} className={`${className} object-cover`} onError={() => setFailedPhoto(photo)} />
        : <span className={`${className} grid shrink-0 place-items-center border border-gold/30 bg-gold/5 text-gold`}><UserRound className="h-1/2 w-1/2" aria-hidden="true" /></span>
}
