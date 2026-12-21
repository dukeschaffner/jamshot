import Link from 'next/link';
import HtmlEmbed from '@/components/marketing/HtmlEmbed';
import MarketingAuthAction from '@/components/marketing/MarketingAuthAction';
import MarketingYouTubeShort from '@/components/marketing/MarketingYouTubeShort';
import styles from '../MarketingSite.module.css';

function ArticleSection({ section, anchor }) {
  if (section.type === 'heading') {
    return <h2 id={anchor}>{section.heading}</h2>;
  }

  if (section.type === 'callout') {
    return (
      <div className={styles.articleCallout}>
        {section.heading && <h2>{section.heading}</h2>}
        {section.children}
        {section.buttonLabel && section.buttonHref && (
          <MarketingAuthAction
            action={{
              label: section.buttonLabel,
              href: section.buttonHref,
              variant: 'primary',
            }}
          />
        )}
      </div>
    );
  }

  if (section.type === 'html') {
    return <HtmlEmbed html={section.html} caption={section.caption} />;
  }

  if (section.type === 'youtubeShort') {
    return (
      <MarketingYouTubeShort
        videoId={section.videoId}
        title={section.title}
        caption={section.caption}
      />
    );
  }

  return section.children;
}

export default function MarketingArticle({
  cover,
  backHref = '/guides',
  backLabel = 'Back to Guides',
  meta,
  headline,
  intro,
  sections = [],
}) {

  return (
    <article className={styles.editorial}>
      <header className={styles.editorialHero}>
        <img src={cover} alt="" />
        <div>
          <Link href={backHref}>← {backLabel}</Link>
          {meta && <p className={styles.editorialCategory}>{meta}</p>}
          <h1>{headline}</h1>
        </div>
      </header>
      <div className={styles.readingLayout}>
        <nav className={styles.contents} aria-label="In this guide">
          <strong>In this guide</strong>
          {sections.map((section, index) => section.type === 'heading' && (
            <a key={index} href={`#section-${index + 1}`}>{section.heading}</a>
          ))}
        </nav>
        <div className={styles.articleBody}>
          <div className={styles.articleIntro}>{intro}</div>
          {sections.map((section, index) => (
            <ArticleSection key={section.key || index} section={section} anchor={`section-${index + 1}`} />
          ))}
        </div>
      </div>
    </article>
  );
}

export function MarketingArticleBody({ sections = [] }) {
  const reveal = `${styles.reveal} marketing-reveal`;

  return (
    <div className={`${styles.articleLayout} ${styles.sectionPad}`}>
      <div className={`${styles.articleBody} ${reveal}`} data-reveal>
        {sections.map((section, index) => (
          <ArticleSection key={section.key || index} section={section} />
        ))}
      </div>
    </div>
  );
}
