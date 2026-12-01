// Used to seed a new user's first set of categories. Mirrors the client's
// mock copy so a brand-new account doesn't start with an empty list.
module.exports = [
  {
    key: 'necessary',
    label: 'Necessary',
    description:
      "These cookies are essential for core site functionality, such as secure login and remembering your consent choices. They don't collect any personally identifiable information.",
    order: 0,
  },
  {
    key: 'functional',
    label: 'Functional',
    description:
      'These cookies enable extra functionality like social media sharing, live chat widgets, and remembering preferences you set while browsing.',
    order: 1,
  },
  {
    key: 'analytics',
    label: 'Analytics',
    description:
      'These cookies help understand how visitors use the site — pages viewed, time spent, and traffic sources — so the experience can be improved over time.',
    order: 2,
  },
  {
    key: 'performance',
    label: 'Performance',
    description:
      'These cookies track key performance metrics of the site, helping identify slow pages or errors that affect the visitor experience.',
    order: 3,
  },
  {
    key: 'advertisement',
    label: 'Advertisement',
    description:
      'These cookies are used to show visitors more relevant ads based on past browsing activity, and to measure how effective ad campaigns are.',
    order: 4,
  },
];
