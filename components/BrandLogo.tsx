import { cn } from '@/lib/utils';

export const DEFAULT_LOGO = '/logo.png';

interface BrandLogoProps {
  /** Logo dell'organizzazione (Impostazioni); senza, il logo EVA CALÒR. */
  src?: string | null;
  alt?: string | null;
  className?: string;
}

/** Logo unico dell'app: stessa immagine in login, menu, dettaglio rapportino e PDF. */
export default function BrandLogo({ src, alt, className }: BrandLogoProps) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- può essere un data: URL dalle Impostazioni
    <img
      src={src || DEFAULT_LOGO}
      alt={alt || 'EVA CALÒR'}
      className={cn('object-contain', className)}
    />
  );
}
