import styles from './MarketingSite.module.css';

export default function MarketingYouTubeShort({ videoId, title, caption }) {
  if (!videoId) return null;

  return (
    <figure className={`${styles.htmlEmbed} ${styles.youtubeShort}`}>
      <div className={styles.youtubeShortFrame}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}`}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
