const { translate_city } = require("../utils.js");
const Jssoup = require("jssoup").default;
const {
  Scraper,
  postApiPeViitor,
  generateJob,
  getParams,
} = require("peviitor_jsscraper");
const { Counties } = require("../getTownAndCounty.js");

const _counties = new Counties();

const getJobs = async () => {
  const url =
    "https://careers.loreal.com/en/search-jobs/results?ActiveFacetID=798549&CurrentPage=1&RecordsPerPage=15&TotalContentResults=22&Distance=50&RadiusUnitType=0&Keywords=&Location=&ShowRadius=False&IsPagination=False&CustomFacetName=&FacetTerm=&FacetType=0&FacetFilters%5B0%5D.ID=798549&FacetFilters%5B0%5D.FacetType=2&FacetFilters%5B0%5D.Count=13&FacetFilters%5B0%5D.Display=Romania&FacetFilters%5B0%5D.IsApplied=true&FacetFilters%5B0%5D.FieldName=&SearchResultsModuleName=Search+Results&SearchFiltersModuleName=Search+Filters&SortCriteria=0&SortDirection=0&SearchType=5&PostalCode=&ResultsType=0&fc=&fl=&fcf=&afc=&afl=&afcf=&TotalContentPages=2";
  const scraper = new Scraper(url);
  const additionalHeaders = {
    Accept: "application/json",
    "Accept-Language": "en-GB,en;q=0.9",
  };
  scraper.config.headers = { ...scraper.config.headers, ...additionalHeaders };
  const res = await scraper.get_soup("JSON");
  const soup = new Jssoup(res.results);

  const items = soup.findAll("li", { class: "search-results-list__item" });

  const jobs = [];

  for (const item of items) {
    let cities = [];
    let counties = [];
    const job_title = item.find("h3").text.trim();
    const job_link =
      "https://careers.loreal.com" +
      item.find("a", { class: "search-results-list__job-link" }).attrs.href;
    const country = "Romania";
    const city = translate_city(
      item.find("span", { class: "job-location" }).text.split(",")[0].trim()
    );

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
  const company = "Loreal";
  const logo =
    "https://logos-world.net/wp-content/uploads/2020/04/LOreal-Logo.png";
  const jobs = await getJobs();
  const params = getParams(company, logo);
  postApiPeViitor(jobs, params);
};

if (require.main === module) {
  run();
}

module.exports = { run, getJobs, getParams }; // this is needed for our unit test job
