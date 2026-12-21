'use client';

import type { ReactNode } from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import styles from './MarketingSite.module.css';

type SocialLink = {
  platform: string;
  href: string;
  icon: ReactNode;
};

type MarketingSocialLinksProps = {
  name: string;
  links: SocialLink[];
};

export default function MarketingSocialLinks({ name, links }: MarketingSocialLinksProps) {
  return (
    <TooltipProvider>
      <div className={styles.socialLinks}>
        {links.map(({ platform, href, icon }) => {
          const label = `${name} on ${platform}`;
          return (
            <Tooltip key={platform}>
              <TooltipTrigger asChild>
                <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                  {icon}
                </a>
              </TooltipTrigger>
              <TooltipContent>{label}</TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
