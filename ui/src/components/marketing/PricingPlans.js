'use client';

import { useState } from 'react';
import Link from 'next/link';
import styles from './MarketingRefresh.module.css';

const plans = [
  { name: 'Free', price: 'Free', description: 'For trying it out and jumping into collabs', projects: '2', members: 'Up to 5', storage: '1 GB', features: ['Sterio Plugin'] },
  { name: 'Basic', price: '$4.99/month', description: 'For musicians who want private tracks and room to grow', projects: '10', members: 'Up to 10', storage: '10 GB', features: ['Sterio Plugin', 'Private tracks', 'Version history', 'File export', 'Analytics', 'Beta Supporter badge'] },
  { name: 'Premium', price: '$12.99/month', description: 'For regular collaborators who need more space and insight', projects: '50', members: 'Up to 25', storage: '50 GB', features: ['Sterio Plugin', 'Private tracks', 'Version history', 'File export', 'Analytics plus streams by user', 'Beta Supporter badge', 'Priority support'] },
];
const teams = [
  ['5','$29','20','5','50/day, 500 total'],
  ['10','$49','50','10','100/day, 1,000 total'],
  ['25','$99','150','25','250/day, 2,500 total'],
  ['50','$199','400','25','500/day, 5,000 total'],
  ['100','$299','1,000','25','1,000/day, 10,000 total'],
];
export default function PricingPlans() {
  const [type, setType] = useState('individual');
  return <div>
    <div className={styles.tabs} role="group" aria-label="Plan type">
      <button type="button" aria-pressed={type === 'individual'} onClick={() => setType('individual')}>Individual</button>
      <button type="button" aria-pressed={type === 'teams'} onClick={() => setType('teams')}>Teams</button>
    </div>
    {type === 'individual' ? <div className={styles.grid3}>{plans.map(plan => <article className={styles.plan} key={plan.name}>
      {plan.name === 'Premium' && <span className={styles.badge}>Most popular</span>}
      <h2>{plan.name}</h2><p>{plan.description}</p><p className={styles.price}>{plan.price}</p>
      <ul><li>✓ Sterio Plugin</li>{plan.name !== 'Free' && <li>✓ Private tracks</li>}<li>✓ {plan.projects} owned projects</li><li>✓ {plan.members} collaborators per project</li><li>✓ {plan.storage} storage per project</li>{plan.features.filter(f => f !== 'Sterio Plugin' && f !== 'Private tracks').map(f => <li key={f}>✓ {f}</li>)}</ul>
      <Link className="pill-btn gradient-btn" href={plan.name === 'Free' ? '/register' : '/subscribe'}>{plan.name === 'Free' ? 'Start Creating Free' : `Subscribe for ${plan.price}`}</Link>
    </article>)}</div> : <section className={styles.teamPlans}><h2>Team plans for bands, producer groups and crews</h2><p>Every Team plan includes private tracks, a shared Team Dashboard with track folders, 30 GB storage per project, version history and file export.</p>
      <div className={styles.tableWrap}><table><thead><tr><th>Members</th><th>Price</th><th>Owned projects</th><th>Collaborators per project</th><th>Shared upload pool</th></tr></thead><tbody>{teams.map(row => <tr key={row[0]}><td>Up to {row[0]}</td><td>{row[1]}/month</td><td>{row[2]}</td><td>{row[3]}</td><td>{row[4]}</td></tr>)}</tbody></table></div>
      <Link className="pill-btn gradient-btn" href="/teams/create">Create Team</Link><p>Need more than 100 members or unlimited storage? <Link href="/contact">Contact us</Link> about Enterprise.</p>
    </section>}
  </div>;
}
