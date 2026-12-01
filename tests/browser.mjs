import {readFile} from 'node:fs/promises';
import {chromium,firefox,webkit} from 'playwright';
import assert from 'node:assert/strict';
const browser=await ({chromium,firefox,webkit}[process.env.BROWSER||'chromium']).launch();
try{
 const page=await browser.newPage({viewport:{width:Number(process.env.WIDTH||1280),height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.BASE_URL||'http://localhost:8080/',{waitUntil:'networkidle'});
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.textContent.trim()),'Skip to main content');
 await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'main-content');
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
 if(!process.env.BASE_URL){await page.locator('[data-view="topology"]').click();await page.locator('#topology-form').evaluate(f=>f.requestSubmit());assert.equal(await page.locator('.topology-lan').count(),3);assert.match(await page.locator('#topology-status').textContent(),/100 addresses allocated/);const client=page.locator('.client-config').first();await client.locator('button').click();assert.match(await client.locator('p').textContent(),/Valid client/);await client.locator('input').nth(1).fill('10.0.0.1');await client.locator('button').click();assert.match(await client.locator('p').textContent(),/Gateway does not match/);await page.getByRole('button',{name:'Save design',exact:true}).click();await page.reload();await page.locator('[data-view="topology"]').click();await page.getByRole('button',{name:'Restore saved design'}).click();assert.equal(await page.locator('.topology-lan').count(),3);for(const format of ['JSON','CSV']){const pending=page.waitForEvent('download');await page.getByRole('button',{name:'Export '+format}).click();const download=await pending;assert.equal(download.suggestedFilename(),'network-design.'+format.toLowerCase());assert.equal(await download.failure(),null);const file=await download.path();const contents=await readFile(file,'utf8');if(format==='JSON'){const data=JSON.parse(contents);assert.equal(data.plan.allocated,100);assert.equal(data.requests.length,3);}else{assert.match(contents,/Engineering/);assert.match(contents,/192\.168\.0\.0\/26/);}}await page.locator('#topology-add').click();assert.equal(await page.locator('#topology-rows > .topology-input').count(),4);}
 assert.deepEqual(errors,[]);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Page must not overflow viewport');
 console.log('Browser smoke checks passed');
}finally{await browser.close();}
