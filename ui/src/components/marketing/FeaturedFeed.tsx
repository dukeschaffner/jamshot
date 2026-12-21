'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { trackApi } from '@/lib/api';
import { logger } from '@/lib/logger';
import { Skeleton } from '@/components/ui/skeleton';
import styles from './MarketingRefresh.module.css';

const FEATURED_COUNT = 3;
const SKELETON_TINT = 'bg-[#e4f5eb]';

type FeedTrack = {
  guid: string;
  title: string;
  username: string;
};

function FeedCardSkeleton() {
  return (
    <div className={`${styles.card} ${styles.feedCard}`} aria-hidden="true">
      <Skeleton className={`${SKELETON_TINT} h-3 w-12 mb-4`} />
      <Skeleton className={`${SKELETON_TINT} h-6 w-3/4 mb-3`} />
      <Skeleton className={`${SKELETON_TINT} h-4 w-1/3 mb-4`} />
      <Skeleton className={`${SKELETON_TINT} h-4 w-1/2`} />
    </div>
  );
}

export default function FeaturedFeed() {
  const [tracks, setTracks] = useState<FeedTrack[] | null>(null);

  useEffect(() => {
    let active = true;
    trackApi
      .getFeed('popular', 1)
      .then((response) => {
        if (!active) return;
        const feed: FeedTrack[] = Array.isArray(response.data) ? response.data : [];
        setTracks(feed.filter((track) => track.guid).slice(0, FEATURED_COUNT));
      })
      .catch((error) => {
        logger.error('Failed to load featured feed tracks', error);
        if (active) setTracks([]);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={`${styles.band} ${styles.feedSection}`}>
      <div className={styles.feedIntro}>
        <div>
          <p className={styles.eyebrow}>Find your next collab</p>
          <h2>Fresh ideas on the feed</h2>
          <p>Real tracks from real musicians, waiting for their next layer.</p>
          <Link className="pill-btn gradient-btn" href="/feed">
            Browse Tracks
          </Link>
        </div>
        <img
          src="/marketing/studio-session.webp"
          alt="Musicians working together at a studio mixing console"
          loading="lazy"
        />
      </div>

      {tracks === null ? (
        <div className={styles.grid3} role="status" aria-label="Loading tracks">
          {Array.from({ length: FEATURED_COUNT }, (_, index) => (
            <FeedCardSkeleton key={index} />
          ))}
        </div>
      ) : tracks.length ? (
        <div className={styles.grid3}>
          {tracks.map((track) => (
            <article className={`${styles.card} ${styles.feedCard}`} key={track.guid}>
              <span className={styles.feedCardLabel}>Track</span>
              <h3>{track.title}</h3>
              <p>{track.username}</p>
              <Link href={`/track/${track.guid}`}>Explore track →</Link>
            </article>
          ))}
        </div>
      ) : (
        <p className={styles.feedFallback}>Explore the feed to find a track that inspires you.</p>
      )}
    </section>
  );
}
