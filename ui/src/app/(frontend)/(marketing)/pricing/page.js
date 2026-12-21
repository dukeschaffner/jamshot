import Link from 'next/link';
import MarketingLayout from '@/components/marketing/MarketingLayout';
import PricingPlans from '@/components/marketing/PricingPlans';
import MarketingStructuredData from '@/components/marketing/sections/MarketingStructuredData';
import { buildPageMetadata } from '@/lib/marketing/constants';
import { SUBSCRIPTION_PLANS, TEAM_PLANS } from '@sterio/subscription-utils';
import styles from '@/components/marketing/MarketingRefresh.module.css';

const offers = [
  ...Object.values(SUBSCRIPTION_PLANS).map((plan) => ({ name: plan.name, price: plan.price })),
  ...Object.values(TEAM_PLANS)
    .filter((plan) => plan.price != null)
    .map((plan) => ({ name: `Team ${plan.max_users}`, price: plan.price })),
].map(({ name, price }) => ({ '@type': 'Offer', name, price, priceCurrency: 'USD' }));

export const metadata = buildPageMetadata({title:'Pricing',seo:{metaTitle:"Pricing | Sterio",metaDescription:"Start free with public track posts, the Sterio Plugin and 2 private projects. Paid plans from $4.99/month add private tracks, more uploads, more projects and storage.",ogImage:'https://cdn.sterio.fm/images/static/meta-link-logo.png'}}, 'pricing');
const faq = [
  ['Is Sterio free?', 'Yes. With a free account you can post tracks, add layers, use the Sterio Plugin, and start up to 2 private projects with up to 5 collaborators each.'],
  ['Do I need a paid plan to use the Sterio Plugin?', 'No. The plugin is free on every plan.'],
  ['Are my tracks private on the free plan?', 'Tracks you post on the free plan are public on the feed. Your projects are private and invite-only. Private tracks come with Basic and up.'],
  ["What's the difference between Projects and Teams?", 'Projects are private spaces for one song or idea with the people you invite. Teams are an ongoing shared space for a group, with their own tracks, projects and folders.'],
  ['Can I change my plan anytime?', 'Yes. You can upgrade, downgrade, or switch between plans at any time. Upgrades take effect immediately with prorated billing, while downgrades to the free tier take effect at the end of your current billing period.'],
  ['How does billing work when I change plans?', "When upgrading or switching between paid plans, you'll be charged prorated amounts immediately. When downgrading to free, your paid plan continues until the end of your billing period."],
  ['What happens to my content if I downgrade?', "Your existing content will remain accessible, but you'll be limited by the features of your new plan for future uploads."],
  ['Is there a free trial?', "The Free plan lets you explore Sterio's core features. You can upgrade to a paid plan anytime to unlock additional features."],
];
export default function PricingPage() {
  return <MarketingLayout><MarketingStructuredData id="pricing-schema" data={[{'@context':'https://schema.org','@type':'Product',name:'Sterio',offers},{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]} />
    <div className={styles.pricingPage}><header className={styles.pricingHeader}><p className={styles.eyebrow}>Make music together</p><h1>Sterio pricing</h1><p>Make music together for free. Upgrade for private tracks, more projects and more storage, and help support Sterio while it&apos;s in beta.</p></header>
      <PricingPlans />
      <section className={styles.beta}><h2>Why support Sterio during beta?</h2><p>Sterio is still being built, and the people using it are shaping what it becomes. Paid plans keep the lights on, fund new features, and get you a Beta Supporter badge so everyone knows you were here early.</p></section>
      <section className={styles.faqSection}><h2>Pricing questions</h2><div className={styles.faq}>{faq.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
      <section className={styles.final}><h2>Start free. Upgrade anytime.</h2><Link className="pill-btn gradient-btn" href="/register">Start Creating Free</Link></section>
    </div>
  </MarketingLayout>;
}
