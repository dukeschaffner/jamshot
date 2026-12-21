import MarketingLayout from '@/components/marketing/MarketingLayout';
import { buildPageMetadata } from '@/lib/marketing/constants';
import MarketingStructuredData from '@/components/marketing/sections/MarketingStructuredData';
import Link from 'next/link';
import { ArrowDown, Download, AudioLines, SlidersHorizontal, Timer, Upload } from 'lucide-react';
import MarketingYouTubeShort from '@/components/marketing/MarketingYouTubeShort';
import MarketingCenteredActions from '@/components/marketing/sections/MarketingCenteredActions';
import MarketingFeatureCards from '@/components/marketing/sections/MarketingFeatureCards';
import MarketingPluginHero from '@/components/marketing/sections/MarketingPluginHero';
import styles from '@/components/marketing/PluginPage.module.css';

export const metadata = buildPageMetadata(
  {
    title: "Sterio Plugin",
    seo: {
      metaTitle: "Free DAW Plugin for Online Music Collaboration | Sterio",
      metaDescription: "Play Sterio tracks in sync inside Logic Pro, Ableton, FL Studio, GarageBand or any AU/VST3 DAW and record your layer with your own plugins. Free on Mac and Windows.",
      ogImage: "https://cdn.sterio.fm/images/static/plugin.jpg",
      ogImageAlt: "Sterio Plugin loaded on an instrument track inside a DAW",
      noIndex: false,
    },
  },
  "plugin",
);

export default function Page() {
  return (
    <MarketingLayout>

      <MarketingStructuredData
        id="structured-data-plugin"
        data={[{"@id": "https://sterio.fm/plugin#software", "url": "https://sterio.fm/plugin", "name": "Sterio Plugin", "@type": "SoftwareApplication", "image": "https://sterio.fm/marketing/sterio-plugin-screenshot.png", "@context": "https://schema.org", "description": "A DAW plugin that lets musicians play stems from a Sterio track in sync with their DAW and record new parts with their own production setup.", "operatingSystem": "macOS, Windows", "applicationCategory": "MultimediaApplication"}, {"@type": "BreadcrumbList", "@context": "https://schema.org", "itemListElement": [{"item": "https://sterio.fm/", "name": "Home", "@type": "ListItem", "position": 1}, {"item": "https://sterio.fm/plugin", "name": "Sterio Plugin", "@type": "ListItem", "position": 2}]}]}
      />
      <MarketingPluginHero
        eyebrow="Sterio Plugin"
        headline="Collaborate in Sterio without leaving your DAW."
        subhead="Play stems from a Sterio track in sync with your DAW's transport, record a new part with your own instruments and plugins, then bring that take back into the collab."
        image="https://cdn.sterio.fm/images/static/plugin.jpg"
        imageAlt="Sterio Plugin loaded on an instrument MIDI track inside a DAW, with the Sterio plugin window open and a Sterio track loaded."
        caption="load Sterio on an instrument or MIDI track, not an audio track."
      >
        <div id="download" className={styles.installers}>
          <div>
            <a className={styles.downloadButton} href="https://cdn.sterio.fm/plugin/Sterio-Plugin.pkg" aria-describedby="mac-support"><Download size={17} aria-hidden="true" />Download for Mac</a>
            <p id="mac-support">Compatible with major DAWs that support AU or VST3.</p>
          </div>
          <div>
            <a className={styles.downloadButton} href="https://cdn.sterio.fm/plugin/Sterio-Plugin-Windows-x64-VST3.zip" aria-describedby="windows-support"><Download size={17} aria-hidden="true" />Download for Windows</a>
            <p id="windows-support">VST3 plugin and installation guide for Windows x64.</p>
          </div>
        </div>
        <a className={styles.walkthroughButton} href="#how-plugin-works">Explore the walkthrough <ArrowDown size={16} aria-hidden="true" /></a>
      </MarketingPluginHero>
      <section className={styles.walkthrough} id="how-plugin-works">
        <div className={styles.walkthroughSteps}>
          <p className={styles.eyebrow}>Plugin workflow</p>
          <h2>How to use the Sterio plugin</h2>
          <p className={styles.intro}>Pick a track on Sterio, then build your part with the instruments and effects you already use.</p>
          <div className={styles.steps}>
            {[
              ['01', 'Open a Sterio track', 'Choose a collaboration from Sterio and load its stems into the plugin.'],
              ['02', 'Load it on a MIDI track', 'Add Sterio to an instrument or MIDI track, then play the stems with your DAW transport so your new part lands in time.'],
              ['03', 'Record your take', 'Use your own synths, guitar chain, vocal presets, samplers, and mix tools.'],
            ].map(([number, title, text]) => (
              <article className={styles.step} key={number}>
                <span>{number}</span><div><h3>{title}</h3><p>{text}</p></div>
              </article>
            ))}
          </div>
          <Link className={styles.guideCard} href="/guides/collaborate-on-music-online-without-same-daw">
            <img src="/marketing/studio-session.webp" alt="" loading="lazy" />
            <span>Read the guide</span>
            <strong>Collaborating across DAWs <span aria-hidden="true">↗</span></strong>
          </Link>
        </div>
        <div className={styles.tutorial}>
          <div className={styles.tutorialCopy}>
            <h2>Watch the walkthrough</h2>
          </div>
          <MarketingYouTubeShort videoId="5qEYt1Uk1bk" title="How to use the Sterio Plugin in your DAW" caption="Watch the two-and-a-half-minute walkthrough to see how to load the plugin, sync a Sterio track with your DAW, and record your take." />
        </div>
      </section>
      <MarketingFeatureCards
        eyebrow="Built for real sessions"
        heading="Keep the parts of your workflow that already feel good."
        features={[{ icon: <AudioLines size={22} aria-hidden="true" />, title: "Use your own DAW", text: "Stay in Logic, Ableton, FL Studio, Reaper, Studio One, Cubase, or the setup you already trust." }, { icon: <SlidersHorizontal size={22} aria-hidden="true" />, title: "Use your own plugins", text: "Track with your favorite instruments, presets, vocal chains, amp sims, and mix tools." }, { icon: <Timer size={22} aria-hidden="true" />, title: "Stay in time", text: "Hear the Sterio stems locked to your session so the new take lines up naturally." }, { icon: <Upload size={22} aria-hidden="true" />, title: "Bring it back to Sterio", text: "Use the DAW for precision, then return to Sterio for discovery, versions, and collaboration." }]}
      />
      <section className={styles.studioBand}>
        <img src="/marketing/studio-collaboration.webp" alt="Musicians working together in a recording studio" loading="lazy" />
        <div><p className={styles.eyebrow}>Your sound, your setup</p><h2>Make room for another perspective.</h2><p>Bring a new part to a Sterio track using the tools and sounds that make it yours.</p><Link href="/guides/collaborate-on-music-online-without-same-daw">Explore the collaboration guide →</Link></div>
      </section>
      <MarketingCenteredActions
        eyebrow="Need help?"
        heading="Get the plugin into your session."
        text="Check the collaboration guides or contact support if installation, setup, or DAW routing gets in the way."
        anchorId="plugin-help"
        actions={[{ label: "Documentation", href: "/guides", variant: "secondary" }, { label: "Contact Support", href: "/contact", variant: "primary" }]}
      />
    </MarketingLayout>
  );
}
