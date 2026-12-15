export default async function run(page, ui) {
  const bad = [];
  page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  page.on('console', m => { if (m.type() === 'error') bad.push('console: ' + m.text()); });
  page.on('pageerror', e => bad.push('pageerror: ' + e.message));
  const out = {};

  await page.goto('http://localhost:8080/', { waitUntil: 'load' });
  await page.waitForTimeout(600);
  out.index = await page.evaluate(() => ({
    title: document.title,
    activeSection: document.querySelector('main > section.active')?.id,
    doctors: document.querySelectorAll('.doctor-card').length,
    installFab: (() => { const e = document.getElementById('installFab'); const r = e.getBoundingClientRect(); return { shown: !e.hidden, pos: getComputedStyle(e).position, bottom: getComputedStyle(e).bottom, size: Math.round(r.width) + 'x' + Math.round(r.height) }; })(),
    whatsappFab: !!document.querySelector('.whatsapp-fab'),
    removed: {
      banner: !document.getElementById('installBanner'),
      suggestions: !document.querySelector('.chatbot-suggestions'),
      share: !document.querySelector('.share-fab'),
      group: !document.querySelector('.group-fab'),
      facebook: !document.querySelector('.facebook-fab'),
      location: !document.querySelector('.location-fab')
    },
    sw: !!navigator.serviceWorker
  }));

  // install modal works via fab
  await page.click('#installFab');
  await page.waitForTimeout(300);
  out.modalOpen = await page.evaluate(() => document.getElementById('installModal').classList.contains('active'));
  await page.click('.install-modal-close');
  await page.waitForTimeout(200);
  out.modalClosed = await page.evaluate(() => !document.getElementById('installModal').classList.contains('active'));

  // booking still works
  await page.click('.nav-btn[data-target="booking"]');
  await page.waitForTimeout(300);
  await page.selectOption('#bkSpecialty', 'teeth');
  await page.waitForTimeout(150);
  const docs = await page.$$eval('#bkDoctor option', os => os.map(o => o.value).filter(Boolean));
  await page.selectOption('#bkDoctor', docs[1]);
  await page.waitForTimeout(150);
  out.booking = { specialty: 'teeth', doctor: docs[1], days: await page.$$eval('#bkDay option', os => os.length) };

  // chatbot still works
  await page.click('.nav-btn[data-target="home"]');
  await page.waitForTimeout(200);
  await page.click('#chatbot-toggle');
  await page.fill('#chatbot-input', 'ساعات العمل');
  await page.click('#chatbot-send');
  await page.waitForTimeout(500);
  out.chatReply = await page.evaluate(() => [...document.querySelectorAll('.chatbot-message')].pop()?.innerText || '');

  // lab
  await page.goto('http://localhost:8080/Lab.html', { waitUntil: 'load' });
  await page.waitForTimeout(600);
  out.lab = await page.evaluate(() => ({
    title: document.title,
    tests: document.querySelectorAll('#tests-list li').length,
    installFab: (() => { const e = document.getElementById('installFab'); return { shown: !e.hidden, pos: getComputedStyle(e).position, bottom: getComputedStyle(e).bottom, right: getComputedStyle(e).right }; })(),
    heroBtnShown: !document.getElementById('installHeroBtn').hidden,
    removedBanner: !document.getElementById('installBanner'),
    removedSuggestions: !document.querySelector('.chatbot-suggestions')
  }));
  await page.click('#installFab');
  await page.waitForTimeout(300);
  out.labModalOpen = await page.evaluate(() => document.getElementById('installModal').classList.contains('active'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  out.labModalEsc = await page.evaluate(() => !document.getElementById('installModal').classList.contains('active'));

  await page.click('#chatbot-toggle');
  await page.fill('#chatbot-input', 'سعر CBC');
  await page.click('#chatbot-send');
  await page.waitForTimeout(500);
  out.labChatReply = await page.evaluate(() => [...document.querySelectorAll('.chatbot-message')].pop()?.innerText || '');

  return { out, bad };
}
