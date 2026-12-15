export default async function run(page, ui) {
  const url = 'https://www.google.com/maps/search/' + encodeURIComponent('مستشفى الخليل التخصصية البراجيل') + '?hl=ar&gl=eg';
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  const info = await page.evaluate(() => {
    const text = document.body.innerText;
    const links = [...document.querySelectorAll('a[href*="/maps/place/"]')].slice(0, 5).map(a => a.href.slice(0, 200));
    return { url: location.href.slice(0, 300), text: text.slice(0, 2500), links };
  });
  return JSON.stringify(info);
}
