'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pause, Play, Upload } from 'lucide-react';
import { trackApi } from '@/lib/api';
import { useAudio } from '@/lib/AudioContext';
import { logger } from '@/lib/logger';
import { FEATURED_TRACK_GUID } from '@/lib/marketing/constants';
import styles from '../MarketingSite.module.css';

export default function HeroPhoneMock({
  uploadHref = '/upload',
  trackGuid = FEATURED_TRACK_GUID,
}) {
  const trackHref = `/track/${trackGuid}`;
  const { currentTrack, isPlaying, playTrack, togglePlayPause } = useAudio();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const isCurrentTrack = currentTrack?.guid === trackGuid;
  const active = isCurrentTrack && isPlaying;

  async function handlePlay() {
    if (isCurrentTrack) {
      togglePlayPause();
      return;
    }
    setLoading(true);
    setError(false);
    try {
      const response = await trackApi.getTrack(trackGuid);
      const track = Array.isArray(response.data) ? response.data[0] : response.data;
      if (!track?.id) throw new Error('Track unavailable');
      playTrack(track, []);
    } catch (err) {
      logger.error('Failed to play featured marketing track', err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className={styles.phoneMock}>
      <Link className={styles.uploadChip} href={uploadHref}>
        <Upload aria-hidden="true" size={16} strokeWidth={2.4} />
        <span>Upload a musical idea</span>
      </Link>
      <div className={styles.trackCard}>
        <div className={styles.trackTopline}>
          <div>
            <span className={styles.miniLabel}>robstone posted</span>
            <h2>
              <Link className={styles.trackTitleLink} href={trackHref}>
                clean guitar echoes
              </Link>
            </h2>
          </div>
          <span className={styles.genrePill}>hip hop</span>
        </div>
        <div className={styles.waveform} aria-hidden="true">
          {Array.from({ length: 10 }).map((_, index) => (
            <span key={index} />
          ))}
        </div>
        <div className={styles.trackActions}>
          <button type="button" className={styles.iconButton} onClick={handlePlay} disabled={loading} aria-label={active ? 'Pause clean guitar echoes' : 'Play clean guitar echoes'}>
            {active ? <Pause aria-hidden="true" size={18} fill="currentColor" /> : <Play aria-hidden="true" size={18} fill="currentColor" />}
          </button>
          <Link className={styles.takeButton} href={trackHref}>
            Add Your Take
          </Link>
        </div>
        {error && <p role="alert">Unable to play. <Link href={trackHref}>Open the track</Link>.</p>}
      </div>
      <div className={styles.versionStack}>
        <article>
          <img src="https://cdn.sterio.fm/images/static/chris.jpg" alt="Chris Cavazos profile photo" />
          <div>
            <strong>Chris added a take</strong>
            <p>Bass rhythm on another branch.</p>
          </div>
        </article>
        <article>
          <img src="https://cdn.sterio.fm/images/static/duke.jpg" alt="Duke profile photo" />
          <div>
            <strong>Duke added a take</strong>
            <p>80s bass and lead synth on another branch.</p>
          </div>
        </article>
      </div>
    </div>
  );
}
