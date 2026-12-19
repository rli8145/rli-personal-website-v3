interface Job {
  role: string;
  company: string;
  url: string;
  logo: string;
  years: string;
  /** Opens on hover. Keep it to one line, about 80 characters. */
  blurb: string;
  link?: { text: string; url: string };
}

// Most recent first, matching LinkedIn.
export const experience: Job[] = [
  {
    role: 'Software Engineer Intern',
    company: 'Revvity, Inc.',
    url: 'https://www.revvity.com/',
    logo: '/logos/revvity.png',
    years: '2027 – 2027',
    blurb: 'Incoming W27',
  },
  {
    role: 'Research Assistant',
    company: 'University of Waterloo',
    url: 'https://cs.uwaterloo.ca/',
    logo: '/logos/cheriton.svg',
    years: '2026 – 2027',
    blurb: 'Formal modelling, supervised by Prof. Nancy Day',
  },
  {
    role: 'Researcher',
    company: 'WAT.ai',
    url: 'https://watai.ca/',
    logo: '/logos/watai.png',
    years: '2026 – 2026',
    blurb: 'Object state tracking in cooking videos, VLM inference.',
    link: { text: 'chefOST', url: 'https://github.com/chefOST' },
  },
  {
    role: 'Software Engineer Intern',
    company: 'Government of Canada',
    url: 'https://www.canada.ca/en/environment-climate-change/services/water-overview/quantity/national-hydrological-service.html',
    logo: '/logos/canada.svg',
    years: '2026 – 2026',
    blurb: 'Built tooling for 7k+ water stations and 1k+ technicians in the National Hydrological Service',
  },
];
