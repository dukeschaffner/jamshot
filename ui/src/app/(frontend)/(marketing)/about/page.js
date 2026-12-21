import MarketingLayout from '@/components/marketing/MarketingLayout';
import { buildPageMetadata } from '@/lib/marketing/constants';
import MarketingStructuredData from '@/components/marketing/sections/MarketingStructuredData';
import MarketingCardGrid from '@/components/marketing/sections/MarketingCardGrid';
import MarketingCta from '@/components/marketing/sections/MarketingCta';
import MarketingPageHero from '@/components/marketing/sections/MarketingPageHero';
import MarketingStory from '@/components/marketing/sections/MarketingStory';

import { AudioWaveform, MicVocal, Layers3, Drum } from 'lucide-react';
import { FaInstagram, FaYoutube, FaTiktok } from 'react-icons/fa6';
import styles from '@/components/marketing/MarketingSite.module.css';

function SterioMark() {
  return <strong aria-hidden="true">S</strong>;
}

const profile = username => ({platform: 'Sterio', href: `/user/${username}`, icon: SterioMark});
const instagram = href => ({platform: 'Instagram', href, icon: FaInstagram});
const dukeInstagram = instagram('https://www.instagram.com/sunhertzmusicfactory/');
const artistSocials = handle => [
  instagram(`https://www.instagram.com/${handle}/`),
  {platform: 'YouTube', href: `https://www.youtube.com/@${handle}`, icon: FaYoutube},
  {platform: 'TikTok', href: `https://www.tiktok.com/@${handle}`, icon: FaTiktok},
];
const chrisSocials = artistSocials('chris.rcavazos');
const org = {'@id': 'https://sterio.fm/#organization'};
const duke = {'@id': 'https://sterio.fm/about#duke'};
const team = [
  {title: "Duke", role: "Founder", text: "Solo indie and bedroom synth-pop artist who built the tool he wished he'd had when his music friends moved away. He leads the product and still posts his own ideas on Sterio.", image: "https://cdn.sterio.fm/images/static/duke.jpg", links: [dukeInstagram, profile("dukefromsterio")]},
  {title: "Chris Cavazos", role: "Marketing and creative strategy", text: "Guitarist, bassist and producer who runs Sterio's website, content and video, and makes sure Sterio always sounds like musicians talking to musicians.", image: "https://cdn.sterio.fm/images/static/chris.jpg", links: [...chrisSocials, profile("chriscavazos")]},
  {title: "Rob $tone", role: "Artist and creative partner", text: "Hip-hop and rap artist, and one of Sterio's most active collaborators. He makes sure every feature works the way artists actually create.", image: "https://cdn.sterio.fm/images/static/rob.jpg", links: [...artistSocials("robstone"), profile("robstone")]},
];
const beliefs = [
  {title: "Inspiration first", illustration: <AudioWaveform size={32} strokeWidth={1.6} />, text: "Start with the sound, not the folder structure. Post ideas as they come and let inspiration lead."},
  {title: "Anyone can shoot their shot", illustration: <MicVocal size={32} strokeWidth={1.6} />, text: "You don't need connections to get heard. Add something real to a track and let the music speak for itself."},
  {title: "Music is open source", illustration: <Layers3 size={32} strokeWidth={1.6} />, text: "Everyone brings a skill. A bass line, a hook, a drum pocket or a verse can make a track come alive."},
  {title: "Fun belongs in the process", illustration: <Drum size={32} strokeWidth={1.6} />, text: "No release plan, no artwork, no pressure. Just recording ideas and hearing what other musicians hear in them."},
];

export const metadata = buildPageMetadata({seo: {
  metaTitle: "About Sterio | Free Online Music Collaboration",
  metaDescription: "Sterio started with a hard drive of unfinished demos and friends too far apart to jam. Meet founder Duke, the team, and what we believe about making music.",
  ogImage: "/images/duke-sterio.webp", ogImageAlt: "Duke, founder of Sterio",
}}, "about");

export default function Page() {
  return (
    <MarketingLayout>
      <MarketingStructuredData id="structured-data-about" data={{'@context': 'https://schema.org', '@graph': [
        {'@type': 'AboutPage', name: 'About Sterio', url: 'https://sterio.fm/about', about: org},
        {'@type': 'Organization', ...org, name: 'Sterio', url: 'https://sterio.fm', founder: duke},
        {'@type': 'Person', ...duke, name: 'Duke', jobTitle: 'Founder', worksFor: org, sameAs: [dukeInstagram.href]},
        {'@type': 'Person', name: 'Chris Cavazos', jobTitle: 'Marketing and Creative Strategy', worksFor: org, sameAs: chrisSocials.map(link => link.href)},
      ]}} />
      <div className={styles.aboutSections}>
        <MarketingPageHero
          headline="About Sterio"
          subhead="Sterio is an online music collaboration platform where musicians post ideas and record layers on each other's tracks. It was built by musicians who missed making music together, and it started with one artist, a hard drive full of unfinished demos, and friends who'd moved too far away to jam."
          image="/marketing/studio-collaboration.webp" imageAlt="Musicians working together in a recording studio"
        />
        <MarketingStory image="/images/duke-sterio.webp" imageAlt="Duke, founder of Sterio" heading="Why I built Sterio">
          <p>I grew up writing and recording music with my brother and one of our friends. Through high school and college, that&apos;s just what we did. Then everyone graduated and moved in different directions, and the music slowed down. Nobody lost interest. Our schedules just stopped lining up.</p>
          <p>We tried online collaborative DAWs, but every session started with setup. Make a project, organize the files, invite everyone in, then stare at an empty timeline with nothing to react to. The spark was gone before anyone played a note.</p>
          <p>Meanwhile I had a hard drive full of unfinished demos. I loved capturing that first idea way more than turning every song into a full release with artwork, videos and a rollout plan.</p>
          <p>So I built Sterio to feel like jamming again. Post the idea, let someone add the next layer, and keep the music moving before the inspiration fades.</p>
          <p><em>– Duke, founder of Sterio</em></p>
        </MarketingStory>
        <MarketingCardGrid heading="The people behind Sterio" variant="team" cards={team} />
        <MarketingCardGrid heading="Music first. Projects second." variant="beliefs" softBackground cards={beliefs} />
        <MarketingCta heading="Got an idea sitting on your hard drive?" text="Post it on Sterio and hear where other musicians take it." buttonLabel="Start Creating Free" buttonHref="/register" />
      </div>
    </MarketingLayout>
  );
}
