const { translate_city } = require("../utils.js");
const {
  Scraper,
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");
const { Counties } = require("../getTownAndCounty.js");

const _counties = new Counties();

const URL =
  "https://ortec.com/careers/jobs?city=Bucharest";

const getJobs = async () => {
  const scraper = new Scraper(URL);
  const res = await scraper.get_soup("HTML");

  const items = res.findAll("li", { class: "list-none" });

  const jobs = [];

  for (const item of items) {
    const card = item.find("div", { class: "group" });
    if (!card) continue;

    const cityContainer = card.find("div", { class: "text-kicker-1" });
    if (!cityContainer) continue;

    const citySpans = cityContainer.findAll("span");
    const cityRaw = citySpans[0] ? citySpans[0].text.trim() : "";
    if (cityRaw.toLowerCase() !== "bucharest") continue;

    const titleLink = card.find("a", { class: "card-link" });
    if (!titleLink) continue;

    const job_title = titleLink.text.trim();
    const job_link = `https://ortec.com${titleLink.attrs.href}`;

    const city = translate_city(cityRaw);

    const { city: c, county: co } = await _counties.getCounties(city);

    const job = generateJob(job_title, job_link, "Romania", [c], co);
    jobs.push(job);
  }

  return jobs;
};

const run = async () => {
  const company = "Ortec";
  const logo =
    "https://media.academictransfer.com/LT8OEP2nAexUPaM9-WfgcP488FM=/fit-in/490x162/filters:upscale():fill(white)/logos/ortec-en-wide.jpg";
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
