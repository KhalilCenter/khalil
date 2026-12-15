export default async function run(page, ui) {
  const bad = [];
  page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  page.on('console', m => { if (m.type() === 'error') bad.push('console: ' + m.text()); });
  page.on('pageerror', e => bad.push('pageerror: ' + e.message));
  const out = {};

  // Fresh visit (no localStorage) — popup should appear automatically after ~900ms
  await page.goto('http://localhost:8080/', { waitUntil: 'load' });
  await page.waitForTimeout(300);
  out.beforeDelay = await page.evaluate(() => document.getElementById('welcomeOverlay').classList.contains('show'));
  await page.waitForTimeout(1100);
  out.popupShown = await page.evaluate(() => ({
    show: document.getElementById('welcomeOverlay').classList.contains('show'),
    title: document.querySelector('#welcomeTitle')?.textContent,
    benefits: document.querySelectorAll('.welcome-benefits li').length,
    installBtn: document.querySelector('#welcomeInstallBtn')?.textContent.trim()
  }));
  await page.screenshot({ path: 'qa-welcome-popup.png' });

  // Click install button -> should close popup and open install modal
  await page.click('#welcomeInstallBtn');
  await page.waitForTimeout(350);
  out.afterInstallClick = await page.evaluate(() => ({
    popupClosed: !document.getElementById('welcomeOverlay').classList.contains('show'),
    installModalOpen: document.getElementById('installModal').classList.contains('active'),
    seen: localStorage.getItem('elkhalil_welcome_seen')
  }));
  await page.screenshot({ path: 'qa-install-modal.png' });
  await page.click('.install-modal-close');
  await page.waitForTimeout(200);

  // Reload — popup should NOT appear again (seen flag)
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  out.reloadShown = await page.evaluate(() => document.getElementById('welcomeOverlay').classList.contains('show'));

  // Clear storage and test "later" dismiss + backdrop click
  await page.evaluate(() => localStorage.removeItem('elkhalil_welcome_seen'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1200);
  out.secondFreshShown = await page.evaluate(() => document.getElementById('welcomeOverlay').classList.contains('show'));
  await page.click('#welcomeLater');
  await page.waitForTimeout(300);
  out.afterLater = await page.evaluate(() => !document.getElementById('welcomeOverlay').classList.contains('show'));

  // Verify rest of page still works after cleanup
  await page.click('.nav-btn[data-target="booking"]');
  await page.waitForTimeout(300);
  await page.selectOption('#bkSpecialty', 'teeth');
  await page.waitForTimeout(150);
  out.bookingOk = await page.evaluate(() => document.getElementById('bkDoctor').disabled === false);

  return { out, bad };
}
