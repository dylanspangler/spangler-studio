// A realtor and a business client through the Spangler Media request pages, a priced agreement, signing and the deposit.
// Run against a started app: node <this file> <folder holding s.db> <screenshot folder>. Needs ADMIN_PASSWORD=x-pass-12345.
const { chromium } = require('playwright');
const { createClient } = require('@libsql/client');
const base = 'http://127.0.0.1:4399';
const db = createClient({ url: 'file:' + process.argv[2] + '/s.db' });
const q = async (sql, args = []) => (await db.execute({ sql, args })).rows;
const out = process.argv[3];
const findings = [];
const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) findings.push(what); };

async function client(browser, service, pipelineName, cookieRef) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const email = `${service}.${Date.now()}@example.com`;
  await page.goto(base + '/request/' + service);
  await page.fill('input[name=fullName]', service === 'listing' ? 'Morgan Lee' : 'Priya Patel');
  await page.fill('input[name=email]', email);
  await page.fill('input[name=phone]', '(555) 014-3322');
  if (await page.locator('input[name=company]').count()) await page.fill('input[name=company]', 'Northfield Dental');
  await page.fill('input[name=shootDate]', '2027-02-18');
  await page.fill('input[name=venue]', '42 Birch Road, Montclair NJ');
  await page.fill('textarea[name=details]', 'Photos and a drone tour.');
  await page.locator('form button').last().click();
  await page.getByText('Inquiry received').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/m-${service}-received.png` });
  const [contact] = await q('SELECT * FROM contacts WHERE email=?', [email]);
  check(!!contact, `${service}: contact created`);
  const [deal] = await q('SELECT d.*, s.name stage, p.name pipeline FROM deals d JOIN stages s ON s.id=d.stage_id JOIN pipelines p ON p.id=d.pipeline_id WHERE d.contact_id=?', [contact.id]);
  check(deal && deal.pipeline === pipelineName, `${service}: deal in ${pipelineName} (is ${deal && deal.pipeline})`);
  check(deal && deal.stage === 'New Inquiry', `${service}: starts at New Inquiry (is ${deal && deal.stage})`);
  check(deal && deal.event_date === '2027-02-18' && /Birch/.test(deal.venue), `${service}: shoot date and address saved`);
  const wedMail = await q("SELECT subject FROM email_log WHERE contact_id=?", [contact.id]);
  check(!wedMail.some(m => /wedding/i.test(m.subject)), `${service}: no wedding emails sent to a non-wedding client (${wedMail.map(m => m.subject).join(' | ')})`);
  check(wedMail.some(m => /Spangler Media/.test(m.subject)), `${service}: got the Spangler Media inquiry reply`);

  // Studio sends a priced agreement
  const send = await page.context().request.post(base + '/api/admin/action', {
    data: { action: 'send-contract-priced', dealId: deal.id, total: '$650', deposit: '$325', packageName: 'Listing package', packageDetails: 'Photos, drone tour, floor plan' },
    headers: { origin: base, cookie: cookieRef.cookie },
  });
  const sent = await send.json();
  check(send.ok(), `${service}: priced agreement sent ${JSON.stringify(sent).slice(0, 140)}`);
  const [contract] = await q('SELECT * FROM contracts WHERE deal_id=? ORDER BY created_at DESC', [deal.id]);
  if (!contract) { await page.close(); return; }
  const contractMail = await q("SELECT subject, body FROM email_log WHERE deal_id=? AND template_key='contract_ready'", [deal.id]);
  check(contractMail.length === 1 && /Spangler Media/.test(contractMail[0].subject) && !/wedding/i.test(contractMail[0].body), `${service}: agreement email is the Spangler Media version (${contractMail.map(m => m.subject).join()})`);
  const [afterSend] = await q('SELECT s.name stage FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?', [deal.id]);
  check(afterSend.stage === (service === 'listing' ? 'Quote Sent' : 'Contract Sent'), `${service}: stage after sending agreement (${afterSend.stage})`);
  await page.goto(base + '/sign/' + contract.token);
  await page.screenshot({ path: `${out}/m-${service}-agreement.png`, fullPage: true });
  const text = await page.locator('body').innerText();
  check(!/\{\{[a-z_]+\}\}/.test(text), `${service}: agreement has no unfilled {{fields}}`);
  check(!/VidLead|product catalog/i.test(text), `${service}: agreement has no internal catalog notes`);
  const weddingWords = (text.match(/wedding|couple|bride|groom/gi) || []);
  console.log(`     ${service}: wedding words in agreement: ${weddingWords.length} ${[...new Set(weddingWords.map(w => w.toLowerCase()))].join(',')}`);
  await page.locator('input[type=checkbox]').last().check();
  await page.locator('form input:not([type=checkbox])').last().fill(service === 'listing' ? 'Morgan Lee' : 'Priya Patel');
  await page.getByRole('button', { name: 'Sign agreement' }).click();
  await page.getByText('Agreement signed').waitFor({ timeout: 15000 });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${out}/m-${service}-signed.png` });
  const signedText = await page.getByRole('dialog').innerText();
  check(!/date is one step|wedding/i.test(signedText), `${service}: signing message fits a non-wedding client`);
  const signedMail = await q("SELECT subject, body FROM email_log WHERE deal_id=? AND template_key='contract_signed'", [deal.id]);
  check(signedMail.every(m => !/wedding|questionnaire/i.test(m.body)), `${service}: signed email has no wedding wording`);
  await page.waitForURL(/\/pay\//, { timeout: 12000 }).catch(() => null);
  const [invoice] = await q("SELECT * FROM invoices WHERE deal_id=? AND kind='deposit'", [deal.id]);
  check(invoice && invoice.amount_cents === 32500, `${service}: deposit invoice for $325 (${invoice && invoice.amount_cents})`);
  const payText = await page.locator('body').innerText();
  check(/Spangler Media/.test(payText) && !/DS Wedding Films/.test(payText), `${service}: invoice branded Spangler Media`);
  await page.screenshot({ path: `${out}/m-${service}-pay.png`, fullPage: true });
  const [afterSign] = await q('SELECT s.name stage FROM deals d JOIN stages s ON s.id=d.stage_id WHERE d.id=?', [deal.id]);
  check(afterSign.stage === 'Booked', `${service}: moved to Booked after signing (is ${afterSign.stage})`);
  const jobs = await q("SELECT workflow FROM automation_jobs WHERE deal_id=? AND status='pending'", [deal.id]);
  check(!jobs.some(j => j.workflow === 'balance_due'), `${service}: no wedding balance/questionnaire job (${jobs.map(j => j.workflow).join(',')})`);
  check(errors.length === 0, `${service}: no page errors ${errors.join(' | ').slice(0, 200)}`);
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const login = await ctx.request.post(base + '/api/admin/login', { data: { email: 'dylan@spanglermediaco.com', password: 'x-pass-12345' }, headers: { origin: base } });
  const cookieRef = { cookie: (login.headers()['set-cookie'] || '').split(';')[0] };
  check(login.ok(), 'studio sign-in');
  // Realtors book with the terms checkbox instead of a contract: see e2e-client-types.cjs.
  await client(browser, 'commercial', 'Business Projects', cookieRef);
  console.log('\n' + (findings.length ? findings.length + ' FAILED' : 'ALL PASSED'));
  await browser.close();
})().catch(e => { console.log('STOPPED: ' + e.message.split('\n')[0]); process.exit(1); });
