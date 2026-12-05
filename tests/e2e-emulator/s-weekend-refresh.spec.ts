import { test, expect, freshSeed, login, shot, B, H1, A, deleteDocByPath, setDoc } from './support/fixtures';
import { midnight, ymd } from './support/seed';

test.beforeEach(async ({ page }) => {
  await freshSeed();
  await deleteDocByPath(`houses/${H1}/bookings/seeded-booking`);
  await page.addInitScript(() => localStorage.setItem('has_seen_walkthrough', 'true'));
});

test('s: refreshed landing keeps real setup path and fits @mobile', async ({ page }, testInfo) => {
  await page.goto('/');
  const hero = page.getByRole('region', { name: /Sumarbústaðurinn, eins og hann á að vera/ });
  await expect(hero.getByText('Ókeypis. Engin áskrift.')).toBeVisible();
  await expect(hero.getByRole('img')).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Setja upp bústaðinn minn' })).toHaveAttribute('href', '/signup');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => window.innerWidth));
  await shot(page, 's-forsida', testInfo);
  await hero.getByRole('link', { name: 'Setja upp bústaðinn minn' }).click();
  await expect(page).toHaveURL(/\/signup$/);
});

test('s: dashboard to calendar, free, partly booked, booked, live updates and checkout boundary @mobile', async ({ page }, testInfo) => {
  const fridayOffset = (5 - midnight().getUTCDay() + 7) % 7;
  const fri = (weeks = 0) => midnight(fridayOffset + weeks * 7);
  const sat = (weeks = 0) => midnight(fridayOffset + weeks * 7 + 1);
  const sun = (weeks = 0) => midnight(fridayOffset + weeks * 7 + 2);
  const book = async (id: string, start: Date, end: Date, type = 'personal') => {
    await setDoc(`houses/${H1}/bookings/${id}`, {
      house_id: H1, user_id: A.uid, user_name: A.name, start, end, type, created_at: midnight(),
    });
  };
  await book('previous-checkout', midnight(fridayOffset - 2), fri());
  await book('partial', fri(1), sat(1));
  await book('full', fri(2), sun(2));

  await login(page, B);
  const dashboard = page.getByRole('region', { name: 'Næsta helgi' });
  await expect(dashboard.getByText('Laust um helgina')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Innkaupalistinn', exact: true })).toHaveAttribute('href', '/settings?tab=shopping');
  await shot(page, 's-yfirlit', testInfo);
  await dashboard.getByRole('link', { name: 'Skoða í dagatali' }).click();
  await expect(page).toHaveURL(new RegExp(`helgi=${ymd(fri())}`));
  const weekend = page.getByRole('region', { name: 'Helgarstaða' });
  await expect(weekend.getByText('Laust um helgina')).toBeVisible();
  await weekend.getByRole('button', { name: 'Næsta helgi' }).click();
  await expect(weekend.getByText('Ein laus nótt')).toBeVisible();
  await expect(weekend.getByRole('listitem').filter({ hasText: /föstudagur/i })).toContainText('Bókað');
  await expect(weekend.getByRole('listitem').filter({ hasText: /laugardagur/i })).toContainText('Laust');
  await shot(page, 's-dagatal', testInfo);
  await weekend.getByRole('button', { name: 'Bóka lausu nóttina' }).click();
  const dialog = page.getByRole('dialog', { name: 'Ný bókun' });
  await expect(dialog.getByLabel('Upphafsdagur')).toHaveValue(ymd(sat(1)));
  await expect(dialog.getByLabel('Lokadagur')).toHaveValue(ymd(sun(1)));
  await dialog.getByRole('button', { name: 'Hætta við' }).click();

  await weekend.getByRole('button', { name: 'Næsta helgi' }).click();
  await expect(weekend.getByText('Bókað um helgina')).toBeVisible();
  await expect(weekend.getByRole('button', { name: /Bóka (helgina|lausu)/ })).toHaveCount(0);
  await deleteDocByPath(`houses/${H1}/bookings/full`);
  await expect(weekend.getByText('Laust um helgina')).toBeVisible();
  await weekend.getByRole('button', { name: 'Bóka helgina' }).click();
  await expect(dialog.getByLabel('Upphafsdagur')).toHaveValue(ymd(fri(2)));
  await expect(dialog.getByLabel('Lokadagur')).toHaveValue(ymd(sun(2)));
  await dialog.getByRole('button', { name: 'Búa til bókun' }).click();
  await expect(page.getByRole('dialog', { name: 'Bókun staðfest!' })).toBeVisible();
  await page.getByRole('dialog', { name: 'Bókun staðfest!' }).getByRole('button', { name: 'Loka', exact: true }).first().click();
  await expect(weekend.getByText('Bókað um helgina')).toBeVisible();
});
