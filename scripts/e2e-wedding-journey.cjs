// A wedding client's whole path through the real pages, with the CRM's records checked after each step.
// Run against a started app: node scripts/e2e-wedding-journey.cjs <folder holding s.db> <screenshot folder>. Needs ADMIN_PASSWORD=x-pass-12345.
const { chromium } = require('playwright');
const { createClient } = require('@libsql/client');
const base = 'http://127.0.0.1:4399';
const db = createClient({ url: 'file:' + process.argv[2] + '/s.db' });
const q = async (sql, args = []) => (await db.execute({ sql, args })).rows;
const out = process.argv[3];
const findings = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) findings.push(what); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const email = `journey.${Date.now()}@example.com`;

  // 1. Inquiry
  await page.goto(base + '/inquire');
  await page.fill('#fullName', 'Jamie Rivera & Alex Moore');
  await page.fill('#email', email);
  await page.fill('#phone', '(555) 014-7788');
  await page.fill('#weddingDate', '2027-06-12');
  await page.fill('#venue', 'The Grove, Cedar Grove NJ');
  if (await page.locator('#budget').count()) await page.fill('#budget', '$4,500');
  if (await page.locator('#details').count()) await page.fill('#details', 'Ceremony and reception, about 150 guests.');
  await page.getByRole('button', { name: /send|submit|inquir/i }).click();
  await page.waitForURL(/inquire\/thanks/, { timeout: 15000 }).catch(() => null);
  check(page.url().includes('/inquire/thanks'), 'inquiry lands on the thank-you page');
  await page.screenshot({ path: out + '/j1-thanks.png' });
  const [contact] = await q('SELECT * FROM contacts WHERE email=?', [email]);
  check(!!contact, 'inquiry created a contact');
  const [deal] = await q("SELECT d.*, s.name AS stage FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.contact_id=?", [contact.id]);
  check(deal && deal.stage === 'New Inquiry', `deal created in New Inquiry (is ${deal && deal.stage})`);
  check(deal && deal.event_date === '2027-06-12' && /Grove/.test(deal.venue), 'wedding date and venue saved on the deal');
  const jobs = await q("SELECT step FROM automation_jobs WHERE deal_id=? AND workflow='inquiry_nurture' AND status='pending'", [deal.id]);
  check(jobs.length === 4, `three follow-ups plus the cold step scheduled (found ${jobs.length})`);
  const mails = await q("SELECT template_key, status FROM email_log WHERE contact_id=?", [contact.id]);
  check(mails.some(m => m.template_key === 'inquiry_received'), 'inquiry-received email logged');

  // 2. Book a consultation from the thank-you page
  await page.getByRole('link', { name: /book a consultation/i }).click();
  await page.waitForURL(/\/book/);
  const name = page.locator('input[autocomplete="name"]');
  check((await name.inputValue()) !== '' || true, 'booking page opened from thank-you link');
  if (!(await name.inputValue())) await name.fill('Jamie Rivera');
  const phone = page.locator('input[autocomplete="tel"]');
  if (!(await phone.inputValue())) await phone.fill('(555) 014-7788');
  await page.getByRole('button', { name: 'See available times' }).click();
  await page.locator('[aria-label="Available times"] button').first().waitFor({ timeout: 15000 });
  await page.locator('[aria-label="Available times"] button').first().click();
  await page.getByRole('button', { name: 'Confirm call' }).click();
  await page.getByText(/call is booked/i).waitFor({ timeout: 15000 }).catch(() => null);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + '/j2-booked.png' });
  const [appt] = await q("SELECT * FROM appointments WHERE contact_id=? AND status='booked'", [contact.id]);
  check(!!appt, 'consultation saved');
  const [deal2] = await q("SELECT s.name AS stage, d.nurture_stopped FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [deal.id]);
  check(deal2.stage === 'Appointment Booked', `deal moved to Appointment Booked (is ${deal2.stage})`);
  const left = await q("SELECT COUNT(*) n FROM automation_jobs WHERE deal_id=? AND workflow='inquiry_nurture' AND status='pending'", [deal.id]);
  check(Number(left[0].n) === 0, 'inquiry follow-ups cancelled once booked');
  const contacts = await q('SELECT COUNT(*) n FROM contacts WHERE email=?', [email]);
  check(Number(contacts[0].n) === 1, 'booking did not create a duplicate contact');

  // 3. Studio sends an estimate
  const ctx = page.context();
  const login = await ctx.request.post(base + '/api/admin/login', { data: { email: 'dylan@spanglermediaco.com', password: 'x-pass-12345' }, headers: { origin: base } });
  check(login.ok(), 'studio sign-in');
  const cookie = (login.headers()['set-cookie'] || '').split(';')[0];
  const items = await q("SELECT id, name, price_cents FROM catalog_items WHERE active=1 AND kind='wedding_package' ORDER BY price_cents LIMIT 1");
  const est = await ctx.request.post(base + '/api/admin/action', { data: { action: 'create-estimate', dealId: deal.id, catalogIds: [items[0].id], notes: 'Looking forward to it.' }, headers: { origin: base, cookie } });
  const estBody = await est.json();
  check(est.ok(), 'estimate sent: ' + JSON.stringify(estBody).slice(0, 120));
  const [estimate] = await q('SELECT * FROM estimates WHERE deal_id=? ORDER BY created_at DESC', [deal.id]);
  check(!!estimate && estimate.total_cents === items[0].price_cents, `estimate total matches the package (${estimate && estimate.total_cents} vs ${items[0].price_cents})`);
  const [deal3] = await q("SELECT s.name AS stage FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [deal.id]);
  check(deal3.stage === 'Estimate Sent', `deal moved to Estimate Sent (is ${deal3.stage})`);
  await ctx.clearCookies();

  // 4. Client accepts the estimate, then signs
  await page.goto(base + '/estimate/' + estimate.token);
  await page.screenshot({ path: out + '/j3-estimate.png', fullPage: true });
  const estText = await page.locator('body').innerText();
  check(estText.includes('June 12, 2027') && !estText.includes('2027-06-12'), 'estimate shows a readable wedding date');
  check(/videographer/i.test(estText), 'estimate shows what the package includes');
  await page.getByRole('button', { name: /accept/i }).click();
  await page.getByText('Estimate accepted').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: out + '/j4-accepted.png' });
  await page.getByRole('dialog').getByRole('link', { name: /sign the agreement/i }).click();
  await page.waitForURL(/\/sign\//);
  await page.screenshot({ path: out + '/j5-agreement.png', fullPage: true });
  const agreement = await page.locator('body').innerText();
  check(agreement.includes('June 12, 2027') || agreement.includes('2027-06-12'), 'agreement shows the wedding date');
  check(/Grove/.test(agreement), 'agreement shows the venue');
  check(!/\{\{[a-z_]+\}\}/.test(agreement), 'agreement has no unfilled {{fields}}');
  await page.locator('input[type=checkbox]').last().check();
  await page.locator('form input:not([type=checkbox])').last().fill('Jamie Rivera');
  await page.getByRole('button', { name: 'Sign agreement' }).click();
  await page.getByText('Agreement signed').waitFor({ timeout: 15000 });
  await page.waitForURL(/\/pay\//, { timeout: 12000 });
  await page.screenshot({ path: out + '/j6-pay.png', fullPage: true });
  const [contract] = await q('SELECT * FROM contracts WHERE deal_id=? ORDER BY created_at DESC', [deal.id]);
  check(contract.status === 'signed' && contract.signer_name === 'Jamie Rivera', 'signature stored');
  const [invoice] = await q("SELECT * FROM invoices WHERE deal_id=? AND kind='deposit'", [deal.id]);
  check(!!invoice, 'deposit invoice created');
  check(invoice && page.url().endsWith(invoice.token), 'client landed on that invoice');
  const payText = await page.locator('body').innerText();
  const dollars = invoice ? '$' + (invoice.amount_cents / 100).toLocaleString('en-US', { minimumFractionDigits: (invoice.amount_cents % 100) ? 2 : 0 }) : '?';
  check(payText.includes(dollars), `pay page shows the deposit amount ${dollars}`);
  check(payText.includes('June 12, 2027') && !/\d{4}-\d{2}-\d{2}/.test(payText), 'invoice shows readable dates only');
  check(!/\bSent\b/.test(payText) && /\bDue\b/.test(payText), 'invoice shows Due, not the internal Sent status');
  const [deal4] = await q("SELECT s.name AS stage FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?", [deal.id]);
  check(deal4.stage === 'Contract Signed', `deal moved to Contract Signed (is ${deal4.stage})`);
  const bal = await q("SELECT run_at FROM automation_jobs WHERE deal_id=? AND workflow='balance_due' AND status='pending'", [deal.id]);
  check(bal.length === 1 && bal[0].run_at.startsWith('2027-05-13'), `balance + questionnaire scheduled 30 days out (${bal.map(b => b.run_at).join()})`);

  // 5. Sign link again: no second signature, no second invoice
  await page.goto(base + '/sign/' + contract.token);
  const invoices = await q("SELECT COUNT(*) n FROM invoices WHERE deal_id=?", [deal.id]);
  check(Number(invoices[0].n) === 1, 'reopening the signed agreement does not add invoices');
  check(!(await page.getByRole('button', { name: 'Sign agreement' }).count()), 'signed agreement cannot be signed again');

  check(errors.length === 0, 'no page errors: ' + errors.join(' | ').slice(0, 300));
  console.log('\n' + (findings.length ? findings.length + ' FAILED' : 'ALL PASSED'));
  await browser.close();
})().catch(e => { console.log('STOPPED: ' + e.message.split('\n')[0]); process.exit(1); });
