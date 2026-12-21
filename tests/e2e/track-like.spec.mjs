import { expect, loginThroughUi, test } from './support/fixtures.mjs';

async function likeCount(page) {
  const text = await page.getByText(/^\d+ likes?$/).textContent();
  return Number.parseInt(text, 10);
}

test.describe('Liking a collab', () => {
  test('a listener likes a collab and the like persists after reload', { tag: ['@evidence', '@mobile'] }, async (
    { page, isMobile, seed, createUser, evidence },
    testInfo
  ) => {
    testInfo.annotations.push({
      type: 'workflow',
      description:
        'A brand-new listener signs in through the login form, opens the seeded "Pocket drums" collab (layer 1 on "Sunset guitar"), likes it, reloads the page and still sees the like.',
    });
    const listener = await createUser();
    const collab = seed.tracks.drum;
    const like = page.getByRole('button', { name: 'Like', exact: true });
    const unlike = page.getByRole('button', { name: 'Unlike', exact: true });

    await test.step('sign in with email and password', async () => {
      await loginThroughUi(page, listener);
    });

    let before;
    await test.step('open the collab', async () => {
      await page.goto(`/track/${collab.id}`);
      if (!isMobile) {
        // The collab DAW onboarding dialog opens for every new desktop user and covers the page.
        await expect(page.getByRole('heading', { name: 'Welcome to the Sterio DAW' })).toBeVisible();
        await page.getByRole('button', { name: 'Got it' }).click();
      }
      await expect(page.getByText(`Based on "${seed.tracks.gtr.title}"`)).toBeVisible();
      await expect(like).toBeVisible();
      before = await likeCount(page);
      await evidence.shot(page, 'collab before like');
    });

    await test.step('like it', async () => {
      await like.click();
      await expect(unlike).toBeVisible();
      await expect.poll(() => likeCount(page)).toBeGreaterThanOrEqual(before + 1);
      await evidence.shot(page, 'liked');
    });

    await test.step('reload and confirm the like persisted', async () => {
      await page.reload();
      await expect(unlike).toBeVisible();
      expect(await likeCount(page)).toBeGreaterThanOrEqual(before + 1);
      await evidence.shot(page, 'liked after reload');
    });
  });
});
