const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
(async () => {
 const browser = await chromium.launch({headless:true});
 const page = await browser.newPage({viewport:{width:1536,height:1024}, deviceScaleFactor:1});
 const errors=[];
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', m=>{if(m.type()==='error') errors.push(m.text())});
 await page.goto('http://localhost:3000/',{waitUntil:'networkidle'});
 await page.evaluate(()=>document.fonts.ready);
 await page.screenshot({path:'docs/verification/desktop-initial.png',fullPage:true});
 console.log(JSON.stringify(await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,sections:[...document.querySelectorAll('[data-reference-section]')].map(e=>({section:e.dataset.referenceSection,y:Math.round(e.getBoundingClientRect().y),height:Math.round(e.getBoundingClientRect().height)})),fonts:document.fonts.status})),null,2));
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'docs/verification/mobile-initial.png',fullPage:true});
 console.log('mobile',await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight})));
 console.log('errors',errors);
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});

