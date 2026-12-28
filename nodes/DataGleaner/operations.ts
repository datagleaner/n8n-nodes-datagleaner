import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';

export interface ActorOperation {
	actor: string;
	fields: string[];
	optionsName: string;
	lists: string[];
	lineLists?: string[];
	dates: string[];
	simpleFields: string[];
	requireOneOf: string[];
	requireMessage: string;
}

export const ACTOR_OPERATIONS: Record<string, ActorOperation> = {
	getContactDetails: {
		actor: 'website-contact-details-scraper',
		simpleFields: [
			'website',
			'companyName',
			'bestEmail',
			'emailList',
			'phoneList',
			'linkedin',
			'facebook',
			'instagram',
			'status',
			'failureReason',
		],
		fields: ['websites'],
		optionsName: 'contactOptions',
		lists: ['websites'],
		dates: [],
		requireOneOf: ['websites'],
		requireMessage: "Enter at least one website in the 'Websites' field",
	},
	findCompanyWebsite: {
		actor: 'company-domain-finder',
		simpleFields: [
			'input',
			'companyName',
			'found',
			'domain',
			'website',
			'confidence',
			'bestEmail',
			'emailList',
			'phoneList',
			'note',
		],
		fields: ['companies', 'country'],
		optionsName: 'companyOptions',
		lists: [],
		lineLists: ['companies'],
		dates: [],
		requireOneOf: ['companies'],
		requireMessage:
			"Enter at least one company name in the 'Company Names' field, e.g. Stripe or Bosch, Germany",
	},
	findTeamMembers: {
		actor: 'team-page-contacts',
		simpleFields: [
			'companyName',
			'domain',
			'personName',
			'jobTitle',
			'seniority',
			'email',
			'linkedinUrl',
			'input',
			'status',
			'failureReason',
		],
		fields: ['domains', 'maxPeoplePerDomain'],
		optionsName: 'teamOptions',
		lists: ['domains'],
		lineLists: ['companyNames'],
		dates: [],
		requireOneOf: ['domains', 'companyNames'],
		requireMessage:
			"Enter at least one website in the 'Company Websites' field, or add company names under 'Options'",
	},
};

export const RETIRED_OPERATIONS: Record<string, string> = {
	findLocalLeads:
		'This operation was retired on 2026-11-27; use Find Company Website then Website Contact Details',
	getSitemapUrls: 'This operation was retired on 2026-12-06 because its Actor is discontinued',
};

export const operationOptions: INodePropertyOptions[] = [
	{
		name: 'Find Company Website',
		value: 'findCompanyWebsite',
		action: 'Find company website',
		description:
			'Turn company names into their official website domains, with a confidence score and optional emails and phones',
	},
	{
		name: 'Find Team Members',
		value: 'findTeamMembers',
		action: 'Find team members',
		description:
			"Read a company's own team, about or leadership pages for named people with job titles and seniority",
	},
	{
		name: 'Get Contact Details',
		value: 'getContactDetails',
		action: 'Get contact details',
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
		placeholder: 'e.g. stripe.com, https://www.example.com',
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
				placeholder: 'e.g. US',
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
		placeholder: 'e.g. Stripe\nBosch, Germany',
		description:
			'One company per line. Add a location after a comma to tell same-named companies apart. Companies whose website is not found are free.',
		displayOptions: show('findCompanyWebsite'),
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		default: '',
		placeholder: 'e.g. DE',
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
				placeholder: 'e.g. Austin',
				description:
					'City applied to every name that has none of its own. Helps with local businesses.',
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
				placeholder: 'e.g. coffee roaster',
				description: 'A word or two about what the companies do, used to prefer the right match',
			},
			{
				displayName: 'Max Sites for Contacts',
				name: 'maxContactSites',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 500 },
				default: 50,
				description:
					'Only used with Add Emails and Phones. At most this many websites are scanned.',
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
		placeholder: 'e.g. acme.com, https://www.example.com/team',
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
				placeholder: 'e.g. Stripe\nBosch, Germany',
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
				description: 'Team, about and leadership pages read per domain, after the home page',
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

const simplify: INodeProperties[] = [
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
		displayOptions: { show: { '@version': [{ _cnd: { gte: 1.1 } }] } },
	},
];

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
				displayName: 'Fail When the List Is Not Finished',
				name: 'failOnIncomplete',
				type: 'boolean',
				default: false,
				description:
					'Whether to stop with an error when the run hits its time or charge limit before every input is done. When off, the rows found so far are returned and the reason is written to the n8n log.',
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
				typeOptions: { minValue: 10, maxValue: 21600 },
				default: 3600,
				description:
					'How long the run may take on Apify. The node waits for it, so a list of hundreds of websites fits in one execution.',
			},
		],
	},
];

export const operationProperties: INodeProperties[] = [
	...contactDetails,
	...companyWebsite,
	...teamMembers,
	...simplify,
	...runSettings,
];
