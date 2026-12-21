import styles from '../MarketingSite.module.css';

export default function MarketingPageHero({ eyebrow, headline, subhead, image, imageAlt }) {
  const reveal = `${styles.reveal} marketing-reveal`;

  return (
    <section className={`${styles.pageHero} ${image ? styles.photoHero : ''} ${styles.sectionPad}`}>
      <div className={`${styles.narrow} ${reveal}`} data-reveal>
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <h1>{headline}</h1>
        {subhead && <p>{subhead}</p>}
      </div>
      {image && <img className={styles.heroPhoto} src={image} alt={imageAlt} />}
    </section>
  );
}
