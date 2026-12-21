import MarketingAuthAction from '@/components/marketing/MarketingAuthAction';
import { resolveMarketingAsset } from '@/lib/marketing/constants';
import styles from '../MarketingSite.module.css';

export default function MarketingPluginHero({
  eyebrow,
  headline,
  subhead,
  image,
  imageAlt,
  caption,
  actions = [],
  children,
  headingLevel = 'h1',
  captionLabel = 'Important setup note:',
}) {
  const reveal = `${styles.reveal} marketing-reveal`;
  const Heading = headingLevel === 'h2' ? 'h2' : 'h1';

  return (
    <section className={`${styles.pluginHero} ${styles.sectionPad}`}>
      <div className={`${styles.pluginHeroCopy} ${reveal}`} data-reveal>
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <Heading className={styles.pluginHeroHeading}>{headline}</Heading>
        {subhead && <p>{subhead}</p>}
        {children}
        {actions.length > 0 && (
          <div className={styles.centeredActions}>
            {actions.map((action) => (
              <MarketingAuthAction key={`${action.label}-${action.href}`} action={action} />
            ))}
          </div>
        )}
      </div>
      <figure className={`${styles.pluginStage} ${reveal}`} data-reveal>
        <img src={resolveMarketingAsset(image)} alt={imageAlt} />
        {caption && (
          <figcaption>
            {captionLabel && <strong>{captionLabel} </strong>}{caption}
          </figcaption>
        )}
      </figure>
    </section>
  );
}
