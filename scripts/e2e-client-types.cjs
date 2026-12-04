// Browser check of the realtor terms checkbox, the business agreement and the non-wedding delivery pages.
// Run against a started server (ADMIN_PASSWORD=x-pass-12345): node scripts/e2e-client-types.cjs <db folder> <screenshot folder>
const { chromium, devices } = require('playwright');
const { createClient } = require('@libsql/client');
const base = 'http://127.0.0.1:4399';
const db = createClient({ url: 'file:' + process.argv[2] + '/s.db' });
const q = async (sql, args = []) => (await db.execute({ sql, args })).rows;
const out = process.argv[3];
const findings = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) findings.push(what); };

async function request(page, service, name, company) {
  const email = `${service}.${Date.now()}@example.com`;
  await page.goto(base + '/request/' + service);
  await page.fill('input[name=fullName]', name);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=phone]', '(555) 014-3322');
  if (company && await page.locator('input[name=company]').count()) await page.fill('input[name=company]', company);
  await page.fill('input[name=shootDate]', '2027-02-18');
  await page.fill('input[name=venue]', service === 'listing' ? '42 Birch Road, Montclair NJ' : 'Northfield Dental, Summit NJ');
  await page.fill('textarea[name=details]', 'Photos and a drone tour.');
  await page.locator('form button').last().click();
  await page.getByText('Inquiry received').waitFor({ timeout: 15000 });
  const [contact] = await q('SELECT * FROM contacts WHERE email=?', [email]);
  const [deal] = await q('SELECT * FROM deals WHERE contact_id=?', [contact.id]);
  return { contact, deal };
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const login = await ctx.request.post(base + '/api/admin/login', { data: { email: 'dylan@spanglermediaco.com', password: 'x-pass-12345' }, headers: { origin: base } });
  check(login.ok(), 'studio sign-in');
  const cookie = (login.headers()['set-cookie'] || '').split(';')[0];
  const admin = (data) => ctx.request.post(base + '/api/admin/action', { data, headers: { origin: base, cookie } });
  const [name, value] = cookie.split('=');
  const adminCookie = { name, value, url: base };

  // ---- Realtor ----
  const agent = await request(page, 'listing', 'Morgan Lee');
  await ctx.addCookies([adminCookie]);
  await page.goto(base + '/admin/contacts/' + agent.contact.id);
  const sendButton = page.getByRole('button', { name: 'Send booking invoice…' });
  check(await sendButton.count() === 1, 'realtor contact page shows "Send booking invoice"');
  check(await page.getByRole('button', { name: /^Send agreement/ }).count() === 0, 'realtor contact page has no wedding "Send agreement" button');
  await sendButton.click();
  check(await page.getByText('Deposit, due on signing').count() === 0, 'realtor form asks for one price, no deposit split');
  await page.getByLabel('Total').fill('650');
  await page.screenshot({ path: `${out}/t1-admin-realtor-send.png`, fullPage: true });
  await page.getByRole('button', { name: 'Send booking invoice', exact: true }).click();
  await page.getByText(/Booking invoice sent:/).first().waitFor({ timeout: 15000 });
  const [inv] = await q("SELECT * FROM invoices WHERE deal_id=? ORDER BY created_at DESC", [agent.deal.id]);
  check(inv && inv.amount_cents === 65000 && Number(inv.ack_required) === 1, `one $650 invoice that needs the terms (${inv && inv.amount_cents})`);
  await ctx.clearCookies();

  await page.goto(base + '/pay/' + inv.token);
  // Without Stripe connected (the live site until keys are added), the client still reads and acknowledges the terms.
  const payButton = page.getByRole('button', { name: 'Confirm and request payment details' });
  check(await payButton.isDisabled(), 'confirm button is disabled until the box is ticked');
  await page.locator('summary', { hasText: 'Service terms' }).click();
  await page.waitForTimeout(400);
  const payText = await page.locator('body').innerText();
  check(/Use of the media/.test(payText) && /MLS/.test(payText), 'terms open and readable');
  check(/Spangler Media/.test(payText) && !/wedding/i.test(payText), 'pay page is Spangler Media, no wedding words');
  await page.screenshot({ path: `${out}/t2-realtor-pay-terms.png`, fullPage: true });
  await page.getByLabel('I have read and acknowledge the service terms.').check();
  check(!(await payButton.isDisabled()), 'ticking the box enables the button');
  await payButton.click();
  await page.getByText(/Dylan will send you payment details/).waitFor({ timeout: 15000 });
  await page.screenshot({ path: `${out}/t3-realtor-acknowledged.png`, fullPage: true });
  const [after] = await q('SELECT status, ack_at, ack_terms FROM invoices WHERE token=?', [inv.token]);
  check(after.ack_at && /Use of the media/.test(after.ack_terms) && after.status !== 'paid', 'acknowledgment and terms saved, invoice still open');
  await page.reload();
  check(/Dylan will send you payment details/.test(await page.locator('body').innerText()), 'reopening the link remembers the acknowledgment');
  const [activity] = await q("SELECT body FROM activities WHERE deal_id=? AND body LIKE 'Service terms acknowledged%'", [agent.deal.id]);
  check(!!activity, 'acknowledgment appears in the contact history');

  // Phone view of a fresh realtor pay page
  const second = await admin({ action: 'send-realtor-invoice', dealId: agent.deal.id, total: '$400', packageName: 'Twilight photos', packageDetails: '' });
  const secondToken = (await second.json()).invoiceToken;
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const phonePage = await phone.newPage();
  await phonePage.goto(base + '/pay/' + secondToken);
  await phonePage.locator('summary', { hasText: 'Service terms' }).click();
  await phonePage.waitForTimeout(400);
  await phonePage.screenshot({ path: `${out}/t4-realtor-pay-phone.png`, fullPage: true });
  const overflow = await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, 'realtor pay page fits a phone screen');

  // ---- Business ----
  const biz = await request(page, 'commercial', 'Priya Patel', 'Northfield Dental');
  const sent = await admin({ action: 'send-contract-priced', dealId: biz.deal.id, total: '$1,800', deposit: '$900', packageName: 'Brand video', packageDetails: 'Half-day shoot, 90-second film' });
  const token = (await sent.json()).token;
  check(sent.ok() && token, 'business agreement sent');
  await page.goto(base + '/sign/' + token);
  const agreement = await page.locator('body').innerText();
  check(/Production Services Agreement/.test(agreement), 'business client sees the production agreement');
  check(!/wedding|couple|bride|groom/i.test(agreement), 'no wedding words in the business agreement');
  check(/\$1,800/.test(agreement) && /\$900/.test(agreement) && /Northfield Dental/.test(agreement), 'price, deposit and company filled in');
  await page.screenshot({ path: `${out}/t5-business-agreement.png`, fullPage: true });
  await page.locator('input[type=checkbox]').last().check();
  await page.locator('form input:not([type=checkbox])').last().fill('Priya Patel');
  await page.getByRole('button', { name: 'Sign agreement' }).click();
  await page.getByText('Agreement signed').waitFor({ timeout: 15000 });
  await page.waitForURL(/\/pay\//, { timeout: 12000 });
  check(await page.getByLabel('I have read and acknowledge the service terms.').count() === 0, 'a signed business client is not asked to tick terms again');

  // ---- Delivery pages ----
  await ctx.addCookies([adminCookie]);
  await page.goto(base + '/admin/delivery');
  await page.locator('select').first().selectOption(agent.contact.id);
  check(/Property address/.test(await page.locator('body').innerText()), 'builder says "Property address" for a realtor');
  await page.getByRole('button', { name: 'Continue to files' }).click();
  await page.getByLabel('Branded video', { exact: true }).fill('https://drive.google.com/file/d/branded/view');
  await page.getByLabel('Unbranded video (MLS)').fill('https://drive.google.com/file/d/mls/view');
  await page.getByLabel('Photo gallery').fill('https://drive.google.com/drive/folders/photos');
  await page.getByLabel('Download everything').fill('https://drive.google.com/drive/folders/all');
  await page.screenshot({ path: `${out}/t6-admin-delivery-files.png`, fullPage: true });
  await page.getByRole('button', { name: 'Preview page' }).click();
  await page.getByRole('button', { name: 'Publish page' }).click();
  await page.getByText('Delivery page published and ready to share').waitFor({ timeout: 15000 });
  const message = await page.locator('textarea').inputValue();
  check(/unbranded video for the MLS/.test(message) && !/wedding/i.test(message), 'realtor delivery message fits a realtor');
  const link = await page.getByLabel('Page link').inputValue();
  await page.screenshot({ path: `${out}/t7-admin-delivery-done.png`, fullPage: true });
  await ctx.clearCookies();
  await page.goto(link);
  const deliveryText = await page.locator('body').innerText();
  check(/Your listing media/.test(deliveryText) && /Unbranded video \(MLS\)/.test(deliveryText) && !/wedding/i.test(deliveryText), 'realtor delivery page lists the listing media');
  await page.screenshot({ path: `${out}/t8-realtor-delivery.png`, fullPage: true });
  await phonePage.goto(link);
  await phonePage.screenshot({ path: `${out}/t9-realtor-delivery-phone.png`, fullPage: true });
  check(!(await phonePage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'delivery page fits a phone screen');
  const [delivered] = await q('SELECT s.name FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?', [agent.deal.id]);
  check(delivered.name === 'Delivered', `realtor moved to Delivered when the page was published (${delivered.name})`);

  check(errors.length === 0, 'no page errors ' + errors.join(' | ').slice(0, 300));
  console.log('\n' + (findings.length ? findings.length + ' FAILED' : 'ALL PASSED'));
  await browser.close();
})().catch(e => { console.log('STOPPED: ' + e.message.split('\n')[0]); process.exit(1); });
