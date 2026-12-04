const axios = require("axios");
const { translate_city } = require("../utils.js");
const {
  Scraper,
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");
const { Counties } = require("../getTownAndCounty.js");

const _counties = new Counties();
const API_URL =
  "https://michelinhr.wd3.myworkdayjobs.com/wday/cxs/michelinhr/Michelin/jobs";
const JOB_URL_PREFIX =
  "https://michelinhr.wd3.myworkdayjobs.com/en-US/Michelin";
const LIMIT = 20;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const postWithRetry = async (scraper, data, retries = 5) => {
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      return await scraper.post(data);
    } catch (error) {
      if (attempt === retries) {
        throw error;
      }
      await delay(attempt * 3000);
    }
  }
};

const getJobLocationsFromDetail = async (jobLink) => {
  const response = await axios.get(jobLink, {
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "text/html",
    },
    responseType: "text",
  });

  const jsonLdText = String(response.data).match(
    /<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/i,
  )?.[1];

  if (!jsonLdText) {
    return [];
  }

  try {
    const data = JSON.parse(jsonLdText);
    const locality = data?.jobLocation?.address?.addressLocality || "";

    if (!locality) {
      return [];
    }

    return locality
      .split(/[;,]/)
      .map((value) => value.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
};

const getCitiesAndCounties = async (locationNames) => {
  let cities = [];
  let counties = [];

  const locationCandidates = locationNames.flatMap((locationName) => {
    const trimmed = locationName.trim();
    const normalized = trimmed.replace(/\s+/g, " ");
    const withoutPrefix = normalized.replace(/^[A-Z]+\s+/, "");

    return [
      ...new Set([normalized, withoutPrefix, normalized.split(" ").pop()]),
    ].filter(Boolean);
  });

  for (const locationName of locationCandidates) {
    const cityName = translate_city(locationName);
    const { city, county } = await _counties.getCounties(cityName);

    if (city) {
      cities.push(city);
      counties = [...new Set([...counties, ...county])];
    }
  }

  return {
    cities: [...new Set(cities)],
    counties,
  };
};

const getJobs = async () => {
  const scraper = new Scraper(API_URL);
  scraper.config.headers = {
    ...scraper.config.headers,
    "Content-Type": "application/json",
    Accept: "application/json",
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    Origin: "https://michelinhr.wd3.myworkdayjobs.com",
    Referer: "https://michelinhr.wd3.myworkdayjobs.com/en-US/Michelin",
  };
  scraper.headers = scraper.config;

  const data = {
    appliedFacets: {
      Location_Country: ["f2e609fe92974a55a05fc1cdc2852122"],
    },
    limit: LIMIT,
    offset: 0,
    searchText: "",
  };

  let response = await postWithRetry(scraper, data);
  const jobs = [];
  const total = response.total || 0;
  const numberOfPages = Math.ceil(total / LIMIT);

  for (let pageIndex = 0; pageIndex < numberOfPages; pageIndex += 1) {
    const items = response.jobPostings || [];

    for (const item of items) {
      const job_title = item.title;
      const externalPath = item.externalPath;

      if (!job_title || !externalPath) {
        continue;
      }

      const job_link = `${JOB_URL_PREFIX}${externalPath}`;
      const remote = item.remoteType ? [item.remoteType.toLowerCase()] : [];
      const locationsText = item.locationsText || "";

      let rawLocations = locationsText
        .split(",")
        .map((location) => location.trim())
        .filter(Boolean);

      if (
        !rawLocations.length ||
        locationsText.includes("Locations") ||
        rawLocations.some((location) =>
          location.toLowerCase().startsWith("euromaster"),
        )
      ) {
        rawLocations = await getJobLocationsFromDetail(job_link);
      }

      const { cities, counties } = await getCitiesAndCounties(rawLocations);

      jobs.push(
        generateJob(job_title, job_link, "Romania", cities, counties, remote),
      );
    }

    data.offset += LIMIT;
    if (pageIndex < numberOfPages - 1) {
      response = await postWithRetry(scraper, data);
    }
  }

  return jobs;
};

const run = async () => {
  const company = "Michelin";
  const logo =
    "https://1000logos.net/wp-content/uploads/2017/08/Michelin-logo-640x360.png";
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
