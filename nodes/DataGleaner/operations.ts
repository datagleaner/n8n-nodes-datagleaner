import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

/**
 * One operation per live Data Gleaner Actor. Every parameter `name` below is the exact
 * field name in that Actor's input schema (actors/<folder>/.actor/input_schema.json), so the
 * node sends parameters through unchanged, except the fields listed in `lists` (a comma or
 * newline separated string becomes an array) and `dates` (an n8n date becomes YYYY-MM-DD).
 */
export interface ActorOperation {
	actor: string;
	/** Top-level node parameters sent as Actor input. */
	fields: string[];
	/** The node's collection parameter whose entries are also sent as Actor input. */
	optionsName: string;
	lists: string[];
	/** Like `lists`, but split on new lines only, for values that may contain commas (regexes). */
	lineLists?: string[];
	dates: string[];
	/** At least one of these must be non-empty, or the Actor has nothing to do. */
	requireOneOf: string[];
	/** The error shown when none of `requireOneOf` is filled in, in the node's own labels. */
	requireMessage: string;
}

export const ACTOR_OPERATIONS: Record<string, ActorOperation> = {
	getContactDetails: {
		actor: 'website-contact-details-scraper',
		fields: ['websites'],
		optionsName: 'contactOptions',
		lists: ['websites'],
		dates: [],
		requireOneOf: ['websites'],
		requireMessage: 'Enter at least one website',
	},
	findCompanyWebsite: {
		actor: 'company-domain-finder',
		fields: ['companies', 'country'],
		optionsName: 'companyOptions',
		lists: [],
		// Names may contain commas ("Bosch, Germany"), so split on new lines only.
		lineLists: ['companies'],
		dates: [],
		requireOneOf: ['companies'],
		requireMessage: 'Enter at least one company name, e.g. Stripe or Bosch, Germany',
	},
	findTeamMembers: {
		actor: 'team-page-contacts',
		fields: ['domains', 'maxPeoplePerDomain'],
		optionsName: 'teamOptions',
		lists: ['domains'],
		lineLists: ['companyNames'],
		dates: [],
		requireOneOf: ['domains', 'companyNames'],
		requireMessage: 'Enter at least one company website, or add company names under Options',
	},
};

/**
 * Operations removed from the node. A saved workflow may still hold one of these values, so the
 * node refuses it with this message instead of running anything.
 */
export const RETIRED_OPERATIONS: Record<string, string> = {
	findLocalLeads:
		'This operation was retired on 2026-11-27; use Find Company Website then Website Contact Details',
	getSitemapUrls: 'This operation was retired on 2026-12-06 because its Actor is discontinued',
};

export const operationOptions: INodePropertyOptions[] = [
	{
		name: 'Find Company Website',
		value: 'findCompanyWebsite',
		action: 'Find the website of a company from its name',
		description:
			'Turn company names into their official website domains, with a confidence score and optional emails and phones',
	},
	{
		name: 'Find Team Members',
		value: 'findTeamMembers',
		action: 'Find named team members from company websites',
		description:
			"Read a company's own team, about or leadership pages for named people with job titles and seniority",
	},
	{
		name: 'Get Contact Details',
		value: 'getContactDetails',
		action: 'Get contact details from websites',
		description: 'Find emails, phone numbers and social profiles on company websites',
	},
];

const show = (operation: string) => ({ show: { operation: [operation] } });

const contactDetails: INodeProperties[] = [
	{
		displayName: 'Websites',
		name: 'websites',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://www.example.com, stripe.com',
		description:
			'Company websites to scan. Only the same domain is crawled. Separate several values with commas or new lines.',
		displayOptions: show('getContactDetails'),
	},
	{
		displayName: 'Options',
		name: 'contactOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('getContactDetails'),
		options: [
			{
				displayName: 'Default Phone Country',
				name: 'defaultCountry',
				type: 'string',
				default: '',
				placeholder: 'US',
				description:
					"ISO country code used to read local phone numbers when the site's own country cannot be inferred",
			},
			{
				displayName: 'Max Pages Per Site',
				name: 'maxPagesPerSite',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 30 },
				default: 8,
				description: 'Home page plus the most promising contact, about, legal and team pages',
			},
			{
				displayName: 'Respect Robots.txt',
				name: 'respectRobotsTxt',
				type: 'boolean',
				default: true,
				description: "Whether to skip pages that the site's robots.txt disallows",
			},
			{
				displayName: 'Sites in Parallel',
				name: 'maxConcurrency',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 10,
				description: 'How many websites are crawled at the same time',
			},
			{
				displayName: 'Skip Social-Network URLs',
				name: 'skipSocialUrls',
				type: 'boolean',
				default: true,
				description:
					'Whether to drop Facebook, Instagram, LinkedIn, X/Twitter, TikTok, YouTube and Linktree URLs from the list before the run. They are not company websites, and most block crawlers. Applies when the option is not added, too.',
			},
		],
	},
];

const companyWebsite: INodeProperties[] = [
	{
		displayName: 'Company Names',
		name: 'companies',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		placeholder: 'Stripe\nBosch, Germany',
		description:
			'One company per line. Add a location after a comma to tell same-named companies apart. Companies whose website is not found are free.',
		displayOptions: show('findCompanyWebsite'),
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: '',
		placeholder: 'DE',
		description:
			'Country name or ISO code applied to every name that has none of its own. Picks the right local site, e.g. bosch.de over bosch.com.',
		displayOptions: show('findCompanyWebsite'),
	},
	{
		displayName: 'Options',
		name: 'companyOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('findCompanyWebsite'),
		options: [
			{
				displayName: 'Add Emails and Phones',
				name: 'findContacts',
				type: 'boolean',
				default: false,
				description:
					"Whether to also run Data Gleaner's Website Contact Details Scraper on your account for the websites found. It bills its own per-site price on top.",
			},
			{
				displayName: 'City',
				name: 'city',
				type: 'string',
				default: '',
				placeholder: 'Austin',
				description: 'City applied to every name that has none of its own. Helps with local businesses.',
			},
			{
				displayName: 'Companies in Parallel',
				name: 'maxConcurrency',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 20 },
				default: 10,
				description: 'How many companies are looked up at the same time',
			},
			{
				displayName: 'Industry Hint',
				name: 'industry',
				type: 'string',
				default: '',
				placeholder: 'coffee roaster',
				description: 'A word or two about what the companies do, used to prefer the right match',
			},
			{
				displayName: 'Max Sites for Contacts',
				name: 'maxContactSites',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 500 },
				default: 50,
				description: 'Only used with Add Emails and Phones. At most this many websites are scanned.',
			},
			{
				displayName: 'Minimum Confidence',
				name: 'minConfidence',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 0.99, numberPrecision: 2 },
				default: 0.5,
				description:
					'A website is returned (and billed) only at or above this confidence. 0.8 and above is high; lower it to 0.3 to see more guesses.',
			},
			{
				displayName: 'Request Timeout (Seconds)',
				name: 'requestTimeoutSecs',
				type: 'number',
				typeOptions: { minValue: 3, maxValue: 60 },
				default: 15,
				description: 'How long to wait for each page or API answer',
			},
		],
	},
];

const teamMembers: INodeProperties[] = [
	{
		displayName: 'Company Websites',
		name: 'domains',
		type: 'string',
		default: '',
		placeholder: 'acme.com, https://www.example.com/team',
		description:
			'Company domains or team page URLs. Only the same domain is crawled. Separate several values with commas or new lines. Leave empty to use company names under Options instead.',
		displayOptions: show('findTeamMembers'),
	},
	{
		displayName: 'Max People Per Domain',
		name: 'maxPeoplePerDomain',
		type: 'number',
		typeOptions: { minValue: 0, maxValue: 1000 },
		default: 25,
		description:
			'Most senior first. Each person returned is billed, so this is also your cost cap per domain. 0 means no limit.',
		displayOptions: show('findTeamMembers'),
	},
	{
		displayName: 'Options',
		name: 'teamOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('findTeamMembers'),
		options: [
			{
				displayName: 'Company Names (Instead of Websites)',
				name: 'companyNames',
				type: 'string',
				typeOptions: { rows: 3 },
				default: '',
				placeholder: 'Stripe\nBosch, Germany',
				description:
					'One company per line, when you do not have their websites. Runs Company Domain Finder on your account first, which bills its own price per website found. Add a location after a comma to tell same-named companies apart.',
			},
			{
				displayName: 'Delay Between Requests (Seconds)',
				name: 'delaySecs',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 30, numberPrecision: 1 },
				default: 0.5,
				description: 'Polite pause between two requests to the same website',
			},
			{
				displayName: 'Domains in Parallel',
				name: 'maxConcurrency',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50 },
				default: 10,
				description: 'How many domains are crawled at the same time',
			},
			{
				displayName: 'Max Pages Per Domain',
				name: 'maxPagesPerDomain',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 10 },
				default: 4,
				description: 'Team, about, leadership and Impressum pages read per domain, after the home page',
			},
			{
				displayName: 'Request Timeout (Seconds)',
				name: 'requestTimeoutSecs',
				type: 'number',
				typeOptions: { minValue: 3, maxValue: 120 },
				default: 20,
				description: 'How long to wait for each page before retrying',
			},
			{
				displayName: 'Seniority',
				name: 'seniority',
				type: 'multiOptions',
				default: [],
				description:
					'Return only these levels. Leave empty for everyone. People filtered out are not billed.',
				options: [
					{ name: 'Board Member', value: 'board' },
					{ name: 'C-Level, President, Managing Director', value: 'c-level' },
					{ name: 'Director or Head Of', value: 'director' },
					{ name: 'Founder or Owner', value: 'founder' },
					{ name: 'Manager or Lead', value: 'manager' },
					{ name: 'Other Staff', value: 'other' },
					{ name: 'VP or Partner', value: 'vp' },
				],
			},
		],
	},
];

/** Run settings shared by every operation. Not sent as Actor input. */
const runSettings: INodeProperties[] = [
	{
		displayName: 'Run Settings',
		name: 'runSettings',
		type: 'collection',
		placeholder: 'Add Setting',
		default: {},
		options: [
			{
				displayName: 'Extra Input (JSON)',
				name: 'extraInput',
				type: 'json',
				default: '{}',
				description:
					'Any other Actor input fields, merged over the fields above, e.g. {"proxyConfiguration": {"useApifyProxy": true}}. See the Actor\'s input tab on Apify.',
			},
			{
				displayName: 'Max Charge (USD)',
				name: 'maxChargeUsd',
				type: 'number',
				typeOptions: { minValue: 0, numberPrecision: 4 },
				default: 0,
				description:
					'Stop the run once it would charge more than this many US dollars (sent as maxTotalChargeUsd). 0 or empty keeps the Apify account default.',
			},
			{
				displayName: 'Memory (MB)',
				name: 'memory',
				type: 'options',
				default: 1024,
				options: [
					{ name: '256 MB', value: 256 },
					{ name: '512 MB', value: 512 },
					{ name: '1024 MB', value: 1024 },
					{ name: '2048 MB', value: 2048 },
					{ name: '4096 MB', value: 4096 },
				],
			},
			{
				displayName: 'Timeout (Seconds)',
				name: 'timeout',
				type: 'number',
				typeOptions: { minValue: 10, maxValue: 300 },
				default: 300,
				description:
					'Apify waits at most 300 seconds for a synchronous run. Keep inputs small enough to finish in that time.',
			},
		],
	},
];

export const operationProperties: INodeProperties[] = [
	...contactDetails,
	...companyWebsite,
	...teamMembers,
	...runSettings,
];
