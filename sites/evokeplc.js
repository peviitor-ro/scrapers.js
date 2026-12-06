const {
  Scraper,
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");
const { Counties } = require("../getTownAndCounty.js");

const _counties = new Counties();

const getJobs = async () => {
  const url = "https://careers.evokeplc.com/en/jobs/?search=Romania";
  const scraper = new Scraper(url);

  let res;
  try {
    res = await scraper.render_page();
  } catch (error) {
    console.error(`Failed to fetch jobs from ${url}: ${error.message}`);
    return [];
  }

  const html = res.prettify();
  const marker = 'jobs\\":[';
  const start = html.indexOf(marker);
  if (start === -1) return [];
  const arrStart = start + marker.length - 1;
  let depth = 0;
  let end = -1;
  for (let i = arrStart; i < html.length; i++) {
    const ch = html[i];
    if (ch === "[") depth++;
    else if (ch === "]") {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return [];
  const raw = html.slice(arrStart, end + 1).replace(/\\"/g, '"');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    console.error(`Failed to parse jobs: ${e.message}`);
    return [];
  }

  const jobs = [];

  for (const item of parsed) {
    let cities = [];
    let counties = [];
    const job_title = item.title;
    const job_link = "https://careers.evokeplc.com" + item.url;
    const country = "Romania";
    const location = item.locations || "";
    let city = location.split(",")[0].trim();
    if (city === "Bucharest") city = "Bucuresti";

    const { city: c, county: co } = await _counties.getCounties(city);
    if (c) {
      cities.push(c);
      counties = [...new Set([...counties, ...co])];
    }

    const job = generateJob(job_title, job_link, country, cities, counties);
    jobs.push(job);
  }
  return jobs;
};

const run = async () => {
  const company = "evokeplc";
  const logo = "https://careers.evokeplc.com/favicon.ico";
  const jobs = await getJobs();
  if (jobs.length === 0) {
    console.log(`No jobs found for ${company}`);
    return;
  }
  const params = getParams(company, logo);
  postApiPeViitor(jobs, params);
};

if (require.main === module) {
  run();
}

module.exports = { run, getJobs, getParams };
