const puppeteer = require("puppeteer");
const {
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");

const URL = "https://www.ssi-schaefer.com/service/vacancysearch/ro-ro/1319586?query=&query-mobile=&locations=&modesOfEmployment=&taskArea=&query-desktop=&sortcriteria=";

const getJobs = async () => {
  const jobs = [];
  const browser = await puppeteer.launch({
    headless: "new",
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  const page = await browser.newPage();
  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  );

  await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
  await new Promise((resolve) => setTimeout(resolve, 5000));

  const jobData = await page.evaluate(() => {
    const results = document.querySelectorAll(".result");
    return Array.from(results).map((result) => {
      const titleEl = result.querySelector("h3.heading-2");
      const linkEl = result.querySelector("a.result__link");
      const locationEl = result.querySelector(".job-list-location");
      return {
        title: titleEl ? titleEl.textContent.trim() : null,
        link: linkEl ? linkEl.href : null,
        location: locationEl ? locationEl.textContent.replace("Locaţii:", "").trim() : null,
      };
    });
  });

  for (const job of jobData) {
    if (!job.title || !job.link || !job.location) {
      continue;
    }

    jobs.push(generateJob(job.title, job.link, "Romania", [], [], []));
  }

  await browser.close();
  return jobs;
};

const run = async () => {
  const company = "SSISchaefer";
  const logo =
    "https://www.ssi-schaefer.com/resource/crblob/480/a14c9a665a8272cc2b80687168a2e3d7/logo-ssi-schaefer-svg-data.svg";
  const jobs = await getJobs();

  if (jobs.length === 0) {
    console.log(`No jobs found for ${company}.`);
    return;
  }

  const params = getParams(company, logo);
  await postApiPeViitor(jobs, params);
};

if (require.main === module) {
  run();
}

module.exports = { run, getJobs, getParams };