const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const baseURL = process.env.BASE_URL || 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({headless:true});
  const page = await browser.newPage({viewport:{width:1536,height:1024},deviceScaleFactor:1});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
  await page.goto(baseURL, {waitUntil:'networkidle'});
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('h1').count(),1);
  assert.equal(await page.locator('.cx-service-card').count(),6);
  assert.equal(await page.locator('.cx-market-pill').count(),11);
  assert.equal(await page.locator('.cx-industry-list > a').count(),9);
  assert.equal(await page.locator('.cx-floating-interface').count(),6);
  assert.equal(await page.locator('.cx-globe').count(),1);
  assert.equal(await page.locator('.cx-reference').count(),0);
  assert.equal(await page.locator('.cx-project-card').count(),5);
  assert.equal(await page.locator('.cx-process-steps > li').count(),5);
  assert.equal(await page.locator('.cx-video-card button:disabled').count(),3);
  assert.match(await page.locator('h1').innerText(), /grow your business/);
  assert.deepEqual(await page.locator('.cx-service-card h2').allTextContents(),['Website Development','Custom Software','Billing Software','AI Automation','WhatsApp Chatbot','Digital Marketing']);
  const servicesButton=page.getByRole('button',{name:'Services',exact:true});
  await servicesButton.click();
  assert.equal(await page.locator('#service-navigation a').count(),7);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#service-navigation').count(),0);
  assert.equal(await servicesButton.evaluate(e=>e===document.activeElement),true);
  await servicesButton.click();
  await page.locator('h1').click();
  assert.equal(await page.locator('#service-navigation').count(),0);
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  assert.equal(await page.locator('#expanded-navigation').isVisible(),true);
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button',{name:'Open menu',exact:true}).evaluate(e=>e===document.activeElement),true);
  await page.locator('h1').click();
  const routePaths=await page.locator('a[href^="/"]').evaluateAll(els=>[...new Set(els.map(e=>new URL(e.href).pathname))]);
  const routes=[];
  for(const path of routePaths){const response=await page.request.get(baseURL+path);routes.push({path,status:response.status()});assert.equal(response.status(),200,path);}
  const widths=[320,375,390,768,1024,1280,1440,1536,1920,2560];
  const viewports=[];
  for(const width of widths){
    await page.setViewportSize({width,height:width<768?844:1024});
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.waitForTimeout(150);
    const result=await page.evaluate(()=>({
      width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,
      serviceRows:new Set([...document.querySelectorAll('.cx-service-card')].map(e=>Math.round(e.getBoundingClientRect().top))).size,
      clippedText:[...document.querySelectorAll('.cx-service-card h2,.cx-hero h1,.cx-consultation h2')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)
    }));
    assert.equal(result.scrollWidth,width,'Page overflow at '+width);
    assert.deepEqual(result.clippedText,[],'Clipped headings at '+width);
    if(width>=1280) assert.equal(result.serviceRows,1);
    viewports.push(result);
    if(width===390 || width===768 || width===1536){
      await page.screenshot({path:'docs/verification/'+(width===390?'mobile':width===768?'tablet':'desktop')+'-final.png',fullPage:true});
      if(width===390) await page.screenshot({path:'docs/verification/mobile-first-screen.png'});
    }
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Open menu',exact:true}).click();
  await page.locator('#expanded-navigation').getByRole('link',{name:'Website Development',exact:true}).click();
  await page.waitForURL('**/services/website-development');
  assert.equal(await page.locator('#expanded-navigation').count(),0);
  await page.goto(baseURL,{waitUntil:'networkidle'});
  await page.locator('.cx-hero__actions').getByRole('link',{name:'Get a Free Consultation'}).click();
  await page.waitForURL('**/contact');
  await page.goto(baseURL,{waitUntil:'networkidle'});
  await page.setViewportSize({width:1536,height:1024});
  await page.evaluate(()=>window.scrollTo(0,500));
  await page.waitForTimeout(500);
  await page.reload({waitUntil:'networkidle'});
  assert.equal(await page.locator('.pin-spacer').count(),0);
  assert.equal(await page.locator('h1').count(),1);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto(baseURL,{waitUntil:'networkidle'});
  const reducedMotion=await page.locator('.cx-character').evaluate(e=>({transform:getComputedStyle(e).transform,complete:e.complete}));
  assert.equal(reducedMotion.transform,'none');
  assert.equal(reducedMotion.complete,true);
  await page.goto(baseURL+'/?reference=1',{waitUntil:'networkidle'});
  assert.equal(await page.locator('.cx-reference-panel').isVisible(),true);
  await page.screenshot({path:'docs/verification/reference-mode-final.png',fullPage:true});
  await page.goto(baseURL,{waitUntil:'networkidle'});
  const sections=await page.locator('[data-reference-section]').evaluateAll(els=>els.map(e=>({section:e.dataset.referenceSection,y:Math.round(e.getBoundingClientRect().top),height:Math.round(e.getBoundingClientRect().height)})));
  assert.deepEqual(errors,[]);
  const report={passed:true,viewports,routes,sections,reducedMotion,consoleErrors:errors,checked:['desktop and mobile navigation','Escape restores trigger focus','outside click closes dropdown','six ordered service links','all 11 markets','nine industries','five demo projects','five process steps','globe and character loaded','all internal destinations return HTTP 200','no horizontal overflow at ten widths','normal scroll and mid-page refresh','reduced motion','reference mode opt-in','unavailable videos disabled','consultation navigation']};
  fs.writeFileSync('docs/verification/browser-results.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
  await browser.close();
})().catch(error=>{console.error(error);process.exit(1)});
