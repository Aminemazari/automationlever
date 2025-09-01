const { chromium } = require('playwright');
const axios = require('axios');

const API_KEY = 'API_KEY';
const SITE_URL = 'https://jobs.lever.co/leverdemo-8/ae8bc3d9-37e2-44aa-b18a-256f74c1b9fe/apply';
const SITEKEY = 'e33f87f8-88ec-4e1a-9a13-df9bbb1d8120';

(async () => {
  const browser = await chromium.launch({ headless: false ,
      args: [
                '--disable-blink-features=AutomationControlled',
                '--disable-web-security',
                '--disable-features=IsolateOrigins,site-per-process',
                '--disable-site-isolation-trials',
                '--disable-dev-shm-usage',
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-accelerated-2d-canvas',
                '--no-zygote',
                '--disable-gpu',
                
            ]
  });
  
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
    javaScriptEnabled: true,
  });
   const page = await context.newPage();
 let hcaptchaRequestCount = 0;
  let capturedReq = null;
  let allHcaptchaResponses = [];
   page.on('response', async (response) => {
      const url = response.url();
      
      // Check if this is the hCaptcha checksiteconfig request
      if (url.includes('api.hcaptcha.com/checksiteconfig')) {
        hcaptchaRequestCount++;
        console.log(`🔍 hCaptcha request #${hcaptchaRequestCount} detected:`, url);
        
        try {
          // Get the response body
          const responseBody = await response.text();
          console.log(`📋 Response body #${hcaptchaRequestCount}:`, responseBody);
          
          // Parse the JSON response
          const responseData = JSON.parse(responseBody);
           allHcaptchaResponses.push({
            requestNumber: hcaptchaRequestCount,
            url: url,
            data: responseData,
            req: responseData.c?.req || null
          })
          // Check if this is the second request and has the structure we want
          if (hcaptchaRequestCount === 2 && responseData.c && responseData.c.req) {
            capturedReq = responseData.c.req;
            console.log('\n✅ SUCCESS! Captured REQ from second request:');
            console.log('REQ:', capturedReq);
            
            // Also log the full response for reference
            console.log('\n📄 Full second response:');
            console.log(JSON.stringify(responseData, null, 2));
          }
          
        } catch (parseError) {
          console.log(`❌ Failed to parse response #${hcaptchaRequestCount}:`, parseError.message);
        }
      }
    });

  try {
    // Monitor network responses for Set-Cookie headers
    page.on('response', async (response) => {
      const headers = response.headers();
      if (headers['set-cookie']) {
        console.log('🍪 Set-Cookie header found in response from:', response.url());
        console.log('Set-Cookie:', headers['set-cookie']);
      }
    });
      await page.goto(SITE_URL);
      await page.waitForTimeout(3000);
      if (hcaptchaRequestCount >= 2) {
      console.log(`\n✅ Detected ${hcaptchaRequestCount} hCaptcha requests as expected`);
    } else {
      console.log(`\n⚠️ Only detected ${hcaptchaRequestCount} request(s), waiting longer...`);
      await page.waitForTimeout(5000);
    }
    allHcaptchaResponses.forEach((response, index) => {
      console.log(`\nRequest #${response.requestNumber}:`);
      console.log(`REQ: ${response.req || 'No REQ found'}`);
    });
    
    if (capturedReq) {
      console.log('\n🎯 FINAL REQ VALUE (from 2nd request):');
      console.log(capturedReq);
    } else if (allHcaptchaResponses.length > 0 && allHcaptchaResponses[0].req) {
      console.log('\n📝 Using REQ from first request:');
      console.log(allHcaptchaResponses[0].req);
    } else {
      console.log('\n❌ No REQ value captured');
    }

      const title = await page.title();
      const initialCookies = await context.cookies();
    console.log(JSON.stringify(initialCookies, null, 2));
    

    await page.waitForSelector('[data-qa="name-input"]', { timeout: 10000 });
    await page.fill('[data-qa="name-input"]', 'Amine Mazri');

    await page.fill('[data-qa="email-input"]', 'Aminefsd@gmail.com');
    console.log('\n🍪 Cookies after form filling:');





    console.log("this is the req",capturedReq)
   const token = await preSolveCaptcha(initialCookies,capturedReq);
  console.log('Token received:', token);
await page.evaluate((token) => {
   executedFromSubmitButton = true;
    onSuccess(token);
  }, token);
// <-- no URL argument
  }
  catch(e){
    console.log("ooops",e)
  }
  // 3️⃣ Get hCaptcha token from SolveCaptcha
  async function preSolveCaptcha(initialCookies,reqdata) {
    const res = await axios.get('https://api.solvecaptcha.com/in.php', {
      params: {
    key: API_KEY,
    method: 'hcaptcha',
    sitekey: SITEKEY,
    pageurl: SITE_URL,
    json: 1,
    data:reqdata,
 json_cookies: JSON.stringify(initialCookies, null, 2)
}

    },{
      headers: { 'Content-Type': 'application/json' }
    });
    console.log(res)

    if (res.data.status !== 1) throw new Error(res.data.request);
    const taskId = res.data.request;

    while (true) {
      await new Promise(r => setTimeout(r, 5000));
      const result = await axios.get('https://api.solvecaptcha.com/res.php', {
        params: { key: API_KEY, action: 'get', id: taskId, json: 1 }
      });

      if (result.data.status === 1) return result.data.request; // this is the token
      if (result.data.request !== 'CAPCHA_NOT_READY') throw new Error(result.data.request);
    }
  }




  // Wait a few seconds to observe submission
  await page.waitForTimeout(50000000);

  // await browser.close();
})();
