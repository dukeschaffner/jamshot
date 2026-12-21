'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { trackApi } from '@/lib/api';
import styles from './MarketingRefresh.module.css';

export default function FeaturedFeed() {
  const [tracks, setTracks] = useState(null);
  useEffect(() => {
    let active = true;
    trackApi.getFeed('popular', 1).then(response => {
      if (active) setTracks(Array.isArray(response.data) ? response.data.filter(track => track.guid).slice(0, 3) : []);
    }).catch(() => { if (active) setTracks([]); });
    return () => { active = false; };
  }, []);
  return <section className={`${styles.band} ${styles.feedSection}`}><div className={styles.feedIntro}><div><p className={styles.eyebrow}>Find your next collab</p><h2>Fresh ideas on the feed</h2><p>Real tracks from real musicians, waiting for their next layer.</p><Link className="pill-btn gradient-btn" href="/feed">Browse Tracks</Link></div>
    <img src="/marketing/studio-session.webp" alt="Musicians working together at a studio mixing console" loading="lazy" /></div>
    {tracks === null ? <p role="status">Loading tracks...</p> : tracks.length ? <div className={styles.grid3}>{tracks.map(track => <article className={`${styles.card} ${styles.feedCard}`} key={track.guid}><span className={styles.feedCardLabel}>Track</span><h3>{track.title}</h3><p>{track.username}</p><Link href={`/track/${track.guid}`}>Explore track →</Link></article>)}</div> : <p className={styles.feedFallback}>Explore the feed to find a track that inspires you.</p>}
  </section>;
}
