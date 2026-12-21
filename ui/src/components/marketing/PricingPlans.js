'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BYTES_PER_GB,
  MAX_TEAM_CAMP_COLLABORATORS,
  SUBSCRIPTION_PLANS,
  SUBSCRIPTION_TIERS,
  TEAM_CAMP_PROJECT_STORAGE_BYTES,
  TEAM_PLANS,
  formatPrice,
  getProjectPlanFeatures,
} from '@sterio/subscription-utils';
import styles from './MarketingRefresh.module.css';

const PLAN_COPY = {
  [SUBSCRIPTION_TIERS.FREE]: 'For trying it out and jumping into collabs',
  [SUBSCRIPTION_TIERS.BASIC]: 'For musicians who want private tracks and room to grow',
  [SUBSCRIPTION_TIERS.PREMIUM]: 'For regular collaborators who need more space and insight',
};

const MARKETING_HIGHLIGHTS = {
  'Beta Supporter Badge': 'Beta Supporter badge',
  'Priority support': 'Priority support',
};

function displayPrice(price) {
  return Number.isInteger(price) ? `$${price}` : formatPrice(price);
}

function individualFeatures(plan) {
  const { features } = plan;
  const analytics = features.analytics_streams_by_user
    ? 'Analytics plus streams by user'
    : features.analytics && 'Analytics';

  return [
    'Sterio Plugin',
    features.private_tracks && 'Private tracks',
    ...getProjectPlanFeatures(plan).filter((row) => row.included).map((row) => row.label),
    analytics,
    ...plan.highlights.map((highlight) => MARKETING_HIGHLIGHTS[highlight]),
  ].filter(Boolean);
}

const individualPlans = Object.entries(PLAN_COPY).map(([tier, description]) => {
  const plan = SUBSCRIPTION_PLANS[tier];
  const isFree = plan.price === 0;
  const price = isFree ? null : `${displayPrice(plan.price)}/${plan.billing_period}`;

  return {
    name: plan.name,
    description,
    price: price || 'Free',
    features: individualFeatures(plan),
    ctaHref: isFree ? '/register' : '/subscribe',
    ctaLabel: isFree ? 'Start Creating Free' : `Subscribe for ${price}`,
    featured: tier === SUBSCRIPTION_TIERS.PREMIUM,
  };
});

const teamPlans = Object.values(TEAM_PLANS)
  .filter((plan) => plan.price != null)
  .map((plan) => ({
    id: plan.id,
    members: plan.max_users,
    price: `${displayPrice(plan.price)}/${plan.billing_period}`,
    projects: plan.limits.max_projects.toLocaleString('en-US'),
    collaborators: Math.min(plan.max_users, MAX_TEAM_CAMP_COLLABORATORS),
    uploads: `${plan.limits.daily_uploads.toLocaleString('en-US')}/day, ${plan.limits.max_total_uploads.toLocaleString('en-US')} total`,
  }));

const teamStorageGb = TEAM_CAMP_PROJECT_STORAGE_BYTES / BYTES_PER_GB;
const largestTeam = Math.max(...teamPlans.map((plan) => plan.members));

export default function PricingPlans() {
  const [type, setType] = useState('individual');

  return (
    <div>
      <div className={styles.tabs} role="group" aria-label="Plan type">
        <button type="button" aria-pressed={type === 'individual'} onClick={() => setType('individual')}>
          Individual
        </button>
        <button type="button" aria-pressed={type === 'teams'} onClick={() => setType('teams')}>
          Teams
        </button>
      </div>

      {type === 'individual' ? (
        <div className={styles.grid3}>
          {individualPlans.map((plan) => (
            <article className={styles.plan} key={plan.name}>
              {plan.featured && <span className={styles.badge}>Most popular</span>}
              <h2>{plan.name}</h2>
              <p>{plan.description}</p>
              {plan.price !== plan.name && <p className={styles.price}>{plan.price}</p>}
              <ul>
                {plan.features.map((feature) => (
                  <li key={feature}>✓ {feature}</li>
                ))}
              </ul>
              <Link className="pill-btn gradient-btn" href={plan.ctaHref}>
                {plan.ctaLabel}
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <section className={styles.teamPlans}>
          <h2>Team plans for bands, producer groups and crews</h2>
          <p>
            Every Team plan includes private tracks, a shared Team Dashboard with track folders,{' '}
            {teamStorageGb} GB storage per project, version history and file export.
          </p>
          <div className={styles.tableWrap}>
            <table>
              <thead>
                <tr>
                  <th>Members</th>
                  <th>Price</th>
                  <th>Owned projects</th>
                  <th>Collaborators per project</th>
                  <th>Shared upload pool</th>
                </tr>
              </thead>
              <tbody>
                {teamPlans.map((plan) => (
                  <tr key={plan.id}>
                    <td>Up to {plan.members}</td>
                    <td>{plan.price}</td>
                    <td>{plan.projects}</td>
                    <td>{plan.collaborators}</td>
                    <td>{plan.uploads}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Link className="pill-btn gradient-btn" href="/teams/create">
            Create Team
          </Link>
          <p>
            Need more than {largestTeam} members or unlimited storage?{' '}
            <Link href="/contact">Contact us</Link> about Enterprise.
          </p>
        </section>
      )}
    </div>
  );
}
