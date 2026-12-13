'use client';

import { useState, type ComponentPropsWithoutRef } from 'react';

type Props = Pick<ComponentPropsWithoutRef<'img'>, 'loading' | 'decoding' | 'className'> & {
  src: string;
  alt: string;
};

// Remote hosts may serve the crawler but reject browser requests.
// The title card is also useful while a slow external image is loading.
export function PlaybookImage({ src, ...props }: Props) {
  return <Cover key={src} src={src} {...props} />;
}

function Cover({ src, alt, className, loading, decoding }: Props) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const palette = ['#264f52', '#5b4056', '#464361', '#65412b'];
  const color = palette[alt.length % palette.length];
  const background = `radial-gradient(circle at 80% 10%,#fbbf2444,transparent 55%),linear-gradient(135deg,${color},#171717)`;
  if (status === 'failed') {
    return (
      <span
        role="img"
        aria-label={alt}
        className={className}
        style={{ display: 'grid', placeItems: 'center', background, minHeight: '6rem' }}
      >
        <span className="line-clamp-3 px-4 text-center text-sm font-semibold text-white">{alt}</span>
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={loading}
      decoding={decoding ?? 'async'}
      className={className}
      style={{ background: status === 'loading' && src.startsWith('https://') ? background : undefined }}
      ref={(image) => {
        if (image?.complete && status === 'loading') setStatus(image.naturalWidth ? 'ready' : 'failed');
      }}
      onLoad={() => setStatus('ready')}
      onError={() => setStatus('failed')}
    />
  );
}
