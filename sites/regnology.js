const { translate_city } = require("../utils.js");
const {
  Scraper,
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");
const { Counties } = require("../getTownAndCounty.js");

const _counties = new Counties();

const LOCATION_FACET_IDS = [
  "f504a1c1304e1001630dbb6252600000",
  "f504a1c1304e1001630d91e6ca470000",
  "f504a1c1304e1001630cd65151cf0000",
];

const delay = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const postWithRetry = async (scraper, data, retries = 5) => {
  let lastError;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await scraper.post(data);
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        await delay(attempt * 3000);
      }
    }
  }
  throw lastError;
};

const buildJobLink = (externalPath) => {
  const locationsQuery = LOCATION_FACET_IDS
    .map((id) => `locations=${id}`)
    .join("&");
  return `https://regnology.wd103.myworkdayjobs.com/en-US/Regnology${externalPath}?${locationsQuery}`;
};

const getJobs = async () => {
  const url =
    "https://regnology.wd103.myworkdayjobs.com/wday/cxs/regnology/Regnology/jobs";
  const scraper = new Scraper(url);
  const additionalHeaders = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Origin: "https://regnology.wd103.myworkdayjobs.com",
    Referer: "https://regnology.wd103.myworkdayjobs.com/en-US/Regnology",
  };
  scraper.config.headers = { ...scraper.config.headers, ...additionalHeaders };
  scraper.headers = scraper.config;

  const data = {
    appliedFacets: {},
    limit: 20,
    offset: 0,
    searchText: "",
  };

  const first = await postWithRetry(scraper, data);
  const total = first.total;
  const limit = 20;
  const numberOfPages = Math.floor(
    total % limit === 0 ? total / limit : total / limit + 1
  );

  const jobs = [];
  for (let i = 0; i < numberOfPages; i += 1) {
    if (i > 0) {
      data.offset = i * limit;
    }
    const page = await postWithRetry(scraper, data);
    const jobPostings = page.jobPostings || [];

    for (const job of jobPostings) {
      const externalPath = job.externalPath || "";
      if (!/Romania/i.test(externalPath)) continue;

      const pathSegment = externalPath.replace("/job/", "").split("/")[0];
      const cityRaw = pathSegment.replace(/-Romania$/i, "").replace(/-/g, " ");
      const city = translate_city(cityRaw.trim());

      const { city: c, county: co } = await _counties.getCounties(city);
      const finalCity = c || city;
      const finalCounty = co || [];

      const job_link = buildJobLink(externalPath);
      const job_element = generateJob(
        job.title,
        job_link,
        "Romania",
        [finalCity],
        finalCounty
      );
      jobs.push(job_element);
    }
  }

  return jobs;
};

const run = async () => {
  const company = "Regnology";
  const logo =
    "https://www.regnology.net/project/frontend/build/logo-regnology.7537d456.svg";
  const jobs = await getJobs();
  if (jobs.length === 0) {
    console.log(`No jobs found for ${company}`);
    return;
  }
  const params = getParams(company, logo);
  await postApiPeViitor(jobs, params);
};

if (require.main === module) {
  run();
}

module.exports = { run, getJobs, getParams }; // this is needed for our unit test job
