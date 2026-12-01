import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8080/',{waitUntil:'networkidle'});
 await page.locator('#overlap-form').evaluate(f=>f.requestSubmit());
 assert.match(await page.locator('#overlap-result').textContent(),/128/);
 await page.locator('#design-form').evaluate(f=>f.requestSubmit());
 assert.match(await page.locator('#design-result').textContent(),/\/26/);
 await page.locator('#exam-start').evaluate(b=>b.click());
 assert.equal(await page.locator('#exam-questions fieldset').count(),10);
 await page.locator('#exam-form').evaluate(f=>f.requestSubmit());
 assert.match(await page.locator('#exam-report').textContent(),/Score: 0\//);
 await page.locator('[data-view="packet"]').first().click();
 await page.locator('[data-hop="gateway"]').click();
 assert.match(await page.locator('#packet-feedback').textContent(),/Correct/);
 assert.deepEqual(errors,[]);
 console.log('Browser smoke checks passed');
}finally{await browser.close();}
