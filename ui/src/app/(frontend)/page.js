import Link from 'next/link';
import { AudioLines, FolderLock, Users, PenLine, SlidersHorizontal, Guitar, MapPin } from 'lucide-react';
import MarketingLayout from '@/components/marketing/MarketingLayout';
import { buildPageMetadata } from '@/lib/marketing/constants';
import MarketingStructuredData from '@/components/marketing/sections/MarketingStructuredData';
import MarketingHero from '@/components/marketing/sections/MarketingHero';
import MarketingPluginHero from '@/components/marketing/sections/MarketingPluginHero';
import MarketingYouTubeShort from '@/components/marketing/MarketingYouTubeShort';
import FeaturedFeed from '@/components/marketing/FeaturedFeed';
import styles from '@/components/marketing/MarketingRefresh.module.css';

export const metadata = buildPageMetadata({ title: 'Home', seo: {
  metaTitle: "Free Online Music Collaboration for Musicians | Sterio",
  metaDescription: "Post a beat, riff or vocal and let musicians record layers on top, or add yours to their ideas. Free, runs in your browser, works with any DAW.",
  ogImage: 'https://cdn.sterio.fm/images/static/meta-link-logo.png', ogImageAlt: 'Sterio Logo',
}}, 'home');

const faq = [
  ['What is Sterio?', "Sterio is an online music collaboration platform where musicians post ideas and record layers on each other's tracks, right in the browser."],
  ['Is Sterio free?', 'Yes. With a free account you can post tracks, add layers, use the Sterio Plugin, and start up to 2 private projects with up to 5 collaborators each. Paid plans add private tracks, more projects and storage, version history and file export.'],
  ['Do I need a finished song?', 'No. A beat, riff, scratch vocal or rough demo is enough to start a collaboration.'],
  ['Do I need a DAW or special equipment?', "No. Sterio runs in your browser, so any mic works, even the one on your phone or laptop. If you'd rather use your DAW, the Sterio Plugin brings tracks right into your session."],
  ['Which DAWs does the Sterio Plugin work with?', 'Logic Pro, Ableton Live, Pro Tools, FL Studio and GarageBand. The plugin is available for macOS and Windows. GarageBand is macOS-only. The plugin is free for everyone.'],
  ['Can I collaborate privately with just my friends?', "Yes. Projects are private and invite-only, and the free plan includes 2. If you're a band or a regular crew, a Team plan gives everyone a shared space for tracks, projects and folders."],
  ['Does Sterio handle credits and splits?', "Sterio is all about the making part, so credits and splits are up to you and your collaborators. If a collab turns into something you want to release, have a quick chat about who did what and put it in writing. A simple split sheet makes it easy."],
];
export default function HomePage() {
 return <MarketingLayout>
  <MarketingStructuredData id="structured-data-home" data={[
    {'@context':'https://schema.org','@type':'Organization','@id':'https://sterio.fm/#organization',name:'Sterio',url:'https://sterio.fm',logo:'https://cdn.sterio.fm/images/static/meta-link-logo.png'},
    {'@context':'https://schema.org','@type':'WebSite',name:'Sterio',url:'https://sterio.fm/'},
    {'@context':'https://schema.org','@type':'SoftwareApplication',name:'Sterio',applicationCategory:'MultimediaApplication',operatingSystem:'Web, macOS, Windows',description:faq[0][1],offers:{'@type':'Offer',price:'0',priceCurrency:'USD'}},
    // TODO: Confirm the video's upload date before adding the VideoObject schema.
    {'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}
  ]} />
  <MarketingHero eyebrow="For musicians, artists and producers" headline="Online music collaboration for musicians, producers and artists."
    subhead="Post a beat, riff, vocal or rough demo and let other musicians record layers on top. Or find someone else's idea, hit Collab, and add your own. It all runs in your browser, so any mic works, even the one on your phone or laptop."
    phoneMockProps={{uploadHref:'/upload',trackHref:'/track/432c763c-c51a-43af-9a7b-5dd14090b623'}}
    actions={[{label:'Start Creating Free',href:'/register',variant:'primary'},{label:'Browse Tracks',href:'/feed',variant:'secondary'}]}
    stats={[{highlight:'Free',label:'to start'},{highlight:'Runs',label:'in your browser'},{highlight:'DAW plugin',label:'optional'}]} />
  <MarketingPluginHero headingLevel="h2" eyebrow="Keep your workflow" headline="Record inside your DAW with the Sterio Plugin"
    subhead="Load the free Sterio Plugin into your session and it plays your liked tracks in sync, so you can record your layer with your own gear and all your favorite plugins. Works with Logic Pro, Ableton Live, Pro Tools, FL Studio and GarageBand."
    image="https://cdn.sterio.fm/images/static/plugin.jpg" imageAlt="Sterio Plugin loaded in a DAW" caption="Available for macOS and Windows." captionLabel=""
    actions={[{label:'Explore the Plugin',href:'/plugin',variant:'primary'},{label:'Learn How It Works',href:'/plugin#how-plugin-works',variant:'secondary'}]} />
  <section className={styles.videoSection} id="how-it-works"><div><p className={styles.eyebrow}>How it works</p><h2>See how Sterio works</h2>
    <p>See how a musical idea can grow as musicians record their own layers and take it in new directions.</p>
    <div className={styles.steps}>{[['01','Post an original track.','A beat, riff, vocal or rough demo is enough.'],['02','Others hit Collab.','Musicians record their own layer on top.'],['03','Follow every direction.',"Each layer shows what it's based on, so you can hear where the song goes."]].map(([n,t,d])=><article key={n}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div></article>)}</div></div>
    <MarketingYouTubeShort videoId="54Oou1eYmrY" title="See how Sterio works" /></section>
  <section className={styles.band}><h2>Collaborate in public, in private, or with your crew</h2><div className={styles.grid3}>{[
    ['Open collabs',"Post an original track to the feed and anyone can add a layer. Or browse other musicians' ideas and hit Collab on the ones that grab you. Every layer shows what it's based on, so you can follow a song as it grows.",AudioLines],
    ['Projects',"When a collab clicks, take it private. Start a project, invite the people you want, and build the full song together in the project's built-in DAW, right in your browser. Free accounts include 2 projects.",FolderLock],
    ['Teams',"For your band, producer group or regular crew. Share tracks, projects and folders in one place so everyone's ideas stay organized. Available on Team plans.",Users],
  ].map(([h,p,Icon])=><article className={`${styles.card} ${styles.audienceCard}`} key={h}><span className={styles.cardIcon}><Icon aria-hidden="true" size={24} strokeWidth={1.8} /></span><h3>{h}</h3><p>{p}</p></article>)}</div></section>
  <section className={styles.story}><img src="/images/duke-sterio.webp" alt="Duke, founder of Sterio, in a recording studio with guitars and an amp behind him." loading="lazy" /><div><h2>Why we built Sterio</h2>
    <p>Duke grew up making music with his brother and a friend. After college everyone moved in different directions, and the music slowed down. They tried online DAWs, but every session started with setup: projects, invites, files. By the time it was ready, the spark was gone.</p>
    <p>So he built what he wished they'd had. A place where the idea is already moving and anyone can jump in. More like walking into a jam than scheduling a meeting.</p><Link href="/about">Read the full story</Link></div></section>
  <section className={styles.band}><h2>Who Sterio is for</h2><div className={styles.grid4}>{[
    ['Songwriters',"Voice memos piling up? Post the idea and let other musicians fill in what it's missing.",PenLine],
    ['Producers','Need a vocalist, a guitar part or live drums on your beat? Post it and see who jumps in.',SlidersHorizontal],
    ['Instrumentalists','No band, no scene, no problem. Find tracks that need exactly what you play.',Guitar],
    ['Friends in different cities','Keep making music together after everyone moves, without passing files back and forth.',MapPin]
  ].map(([h,p,Icon])=><article className={`${styles.card} ${styles.audienceCard}`} key={h}><span className={styles.cardIcon}><Icon aria-hidden="true" size={24} strokeWidth={1.8} /></span><h3>{h}</h3><p>{p}</p></article>)}</div></section>
  <section className={styles.comparison}>
    <div className={styles.comparisonIntro}>
      <h2>Collaboration without the setup</h2>
      <p>Most music tools were built to manage projects. Sterio was built to keep ideas moving. Here&apos;s what that changes.</p>
    </div>
    <div className={`${styles.tableWrap} ${styles.comparisonTable}`}>
      <table>
        <thead><tr><th scope="col"><span className={styles.comparisonTopicLabel}>Topic</span></th><th scope="col">The usual way</th><th scope="col">On Sterio</th></tr></thead>
        <tbody>
          <tr><th scope="row">Getting started</th><td data-label="The usual way">Create a project, invite people, upload stems, explain the key and tempo.</td><td data-label="On Sterio">Post the idea. The track, BPM and genre are right there for anyone who wants to add a layer.</td></tr>
          <tr><th scope="row">Gear and software</th><td data-label="The usual way">Everyone needs the same DAW, or someone ends up bouncing and re-importing files.</td><td data-label="On Sterio">Record in the browser with any mic, or bring tracks into your DAW with the free plugin.</td></tr>
          <tr><th scope="row">Finding people</th><td data-label="The usual way">You can only collab with people you already know.</td><td data-label="On Sterio">Musicians you&apos;ve never met can find your idea and add what it&apos;s missing.</td></tr>
          <tr><th scope="row">Unfinished ideas</th><td data-label="The usual way">Rough demos sit in your voice memos until they feel &ldquo;ready.&rdquo;</td><td data-label="On Sterio">Rough is the point. A single riff is enough to start.</td></tr>
        </tbody>
      </table>
    </div>
  </section>
  <FeaturedFeed />
  <section className={styles.band}><p className={styles.eyebrow}>Before your first collaboration</p><h2>Questions musicians ask about Sterio</h2><div className={styles.faq}>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a} {q==='Is Sterio free?' && <Link href="/pricing">See pricing</Link>}</p></details>)}</div></section>
  <section className={styles.band}><h2>Learn more about collaborating online</h2><div className={styles.grid3}>{[
    ['How to Start a Long-Distance Collab Without Losing Momentum','Why long-distance collabs usually stall, and how to keep ideas moving between cities.','/guides/long-distance-collab'],
    ['How to Collaborate on Music Online Without Using the Same DAW',"Use audio stems and the Sterio Plugin to work together, whatever DAW everyone's on.",'/guides/collaborate-on-music-online-without-same-daw'],
    ['Browse all guides','Explore more practical advice for making music together.','/guides']
  ].map(([h,p,url])=><article className={styles.card} key={url}><h3>{h}</h3><p>{p}</p><Link href={url}>Read more →</Link></article>)}</div>
    <div className={styles.final}><p className={styles.eyebrow}>Ready when the idea hits</p><h2>Post the start. Find the next part.</h2><p>Your next collaboration can start with a rough idea. Share yours or find a track that needs your sound.</p><Link className="pill-btn gradient-btn" href="/register">Start Creating Free</Link></div></section>
 </MarketingLayout>;
}
