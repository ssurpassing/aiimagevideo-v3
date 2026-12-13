import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pricing & Credit Packs — Transparent AI Image & 4K Video Credits',
  description:
    'Transparent credit pricing for Nano Banana 3, Seedream 5.5, GPT Image 2.6, Veo 3.1 Lite, Kling 4.0, and HappyWan. Free AI Creative Director strategy; pay only when rendering.',
  alternates: {
    canonical: '/pricing',
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
