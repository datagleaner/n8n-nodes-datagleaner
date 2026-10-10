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
	searchHotels: {
		actor: 'google-hotels-scraper',
		fields: ['locations', 'hotelUrls', 'checkIn', 'checkOut', 'maxHotelsPerLocation'],
		optionsName: 'hotelOptions',
		lists: ['locations', 'hotelUrls'],
		dates: ['checkIn', 'checkOut'],
		requireOneOf: ['locations', 'hotelUrls'],
		requireMessage: 'Enter at least one location or hotel URL',
	},
	getWeiboPosts: {
		actor: 'weibo-scraper',
		fields: ['searchQueries', 'userIds', 'maxItemsPerQuery'],
		optionsName: 'weiboOptions',
		lists: ['searchQueries', 'userIds'],
		dates: [],
		requireOneOf: ['searchQueries', 'userIds'],
		requireMessage: 'Enter at least one search keyword or user',
	},
	getBilibiliVideos: {
		actor: 'bilibili-scraper',
		fields: ['searchKeywords', 'videoUrls', 'trendingCategory', 'maxItems'],
		optionsName: 'bilibiliOptions',
		lists: ['searchKeywords', 'videoUrls'],
		dates: [],
		requireOneOf: ['searchKeywords', 'videoUrls', 'trendingCategory'],
		requireMessage: 'Enter a search keyword or video URL, or turn on Trending Videos',
	},
	getSitemapUrls: {
		actor: 'sitemap-extractor',
		fields: ['websites', 'maxUrlsPerSite'],
		optionsName: 'sitemapOptions',
		lists: ['websites'],
		lineLists: ['includeUrlPatterns', 'excludeUrlPatterns'],
		dates: [],
		requireOneOf: ['websites'],
		requireMessage: 'Enter at least one website',
	},
};

export const operationOptions: INodePropertyOptions[] = [
	{
		name: 'Get Bilibili Videos',
		value: 'getBilibiliVideos',
		action: 'Get Bilibili videos',
		description:
			'Search Bilibili videos by keyword, fetch videos by URL or get trending lists, with optional comments and danmaku',
	},
	{
		name: 'Get Contact Details',
		value: 'getContactDetails',
		action: 'Get contact details from websites',
		description: 'Find emails, phone numbers and social profiles on company websites',
	},
	{
		name: 'Get Sitemap URLs',
		value: 'getSitemapUrls',
		action: 'Get all page URLs from sitemaps',
		description:
			"List every page URL in a website's sitemaps, with lastmod and optional HTTP status",
	},
	{
		name: 'Get Weibo Posts',
		value: 'getWeiboPosts',
		action: 'Get Weibo posts',
		description: 'Search Weibo posts by keyword or get the posts of Weibo users',
	},
	{
		name: 'Search Hotels',
		value: 'searchHotels',
		action: 'Search Google Hotels prices',
		description: 'Get Google Hotels listings, ratings and per-provider prices for your dates',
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
		],
	},
];

const hotels: INodeProperties[] = [
	{
		displayName: 'Locations',
		name: 'locations',
		type: 'string',
		default: '',
		placeholder: 'Tokyo, Paris 8e',
		description:
			'Places to search, e.g. Tokyo is searched as "hotels in Tokyo". Leave empty when you give hotel URLs instead. Separate several values with commas or new lines.',
		displayOptions: show('searchHotels'),
	},
	{
		displayName: 'Hotel URLs or Entity IDs',
		name: 'hotelUrls',
		type: 'string',
		default: '',
		placeholder: 'https://www.google.com/travel/hotels/entity/Ch...',
		description:
			'Detail mode: Google Hotels hotel page URLs or entity IDs from earlier results. Separate several values with commas or new lines.',
		displayOptions: show('searchHotels'),
	},
	{
		displayName: 'Check-In Date',
		name: 'checkIn',
		type: 'dateTime',
		default: '',
		description: 'Prices are specific to these dates. Defaults to 30 days from today.',
		displayOptions: show('searchHotels'),
	},
	{
		displayName: 'Check-Out Date',
		name: 'checkOut',
		type: 'dateTime',
		default: '',
		description: 'Must be after check-in. Defaults to check-in plus 2 nights.',
		displayOptions: show('searchHotels'),
	},
	{
		displayName: 'Max Hotels Per Location',
		name: 'maxHotelsPerLocation',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1000 },
		default: 20,
		description: 'Each hotel returned is billed, so this is also your cost cap per location',
		displayOptions: show('searchHotels'),
	},
	{
		displayName: 'Options',
		name: 'hotelOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('searchHotels'),
		options: [
			{
				displayName: 'Adults',
				name: 'adults',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 8 },
				default: 2,
			},
			{
				displayName: 'Currency',
				name: 'currency',
				type: 'string',
				default: 'USD',
				description: 'ISO 4217 code for all prices, e.g. USD, EUR, JPY',
			},
			{
				displayName: 'Fetch Full Details and Offers',
				name: 'includeDetails',
				type: 'boolean',
				default: true,
				description:
					'Whether to add the address, check-in times, website and per-provider price offers (one extra request per hotel)',
			},
			{
				displayName: 'Hotel Class (Stars)',
				name: 'hotelClass',
				type: 'multiOptions',
				default: [],
				description: 'Keep only these star classes',
				options: [
					{ name: '1 Star', value: '1' },
					{ name: '2 Stars', value: '2' },
					{ name: '3 Stars', value: '3' },
					{ name: '4 Stars', value: '4' },
					{ name: '5 Stars', value: '5' },
				],
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: 'en',
				description: 'Interface language code (en, de, ja...)',
			},
			{
				displayName: 'Market Country',
				name: 'countryCode',
				type: 'string',
				default: 'us',
				description: 'Two-letter Google market (us, gb, de...)',
			},
			{
				displayName: 'Max Price Per Night',
				name: 'maxPrice',
				type: 'number',
				typeOptions: { minValue: 0 },
				default: 0,
				description:
					'In your currency. Keep only hotels whose lowest nightly price is at most this.',
			},
			{
				displayName: 'Min Guest Rating',
				name: 'minRating',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5, numberPrecision: 1 },
				default: 4,
				description: 'Keep only hotels rated at least this (1-5)',
			},
			{
				displayName: 'Min Price Per Night',
				name: 'minPrice',
				type: 'number',
				typeOptions: { minValue: 0 },
				default: 0,
				description:
					'In your currency. Keep only hotels whose lowest nightly price is at least this.',
			},
		],
	},
];

const weibo: INodeProperties[] = [
	{
		displayName: 'Search Keywords',
		name: 'searchQueries',
		type: 'string',
		default: '',
		placeholder: '咖啡, iPhone 17',
		description:
			'Keywords to search on Weibo, Chinese or English. Give keywords, users or both. Separate several values with commas or new lines.',
		displayOptions: show('getWeiboPosts'),
	},
	{
		displayName: 'Users',
		name: 'userIds',
		type: 'string',
		default: '',
		placeholder: '1669879400, https://weibo.com/u/1669879400',
		description:
			'Numeric Weibo user IDs or profile URLs. Returns their posts, newest first. Separate several values with commas or new lines.',
		displayOptions: show('getWeiboPosts'),
	},
	{
		displayName: 'Max Posts Per Keyword or User',
		name: 'maxItemsPerQuery',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1000 },
		default: 100,
		description: 'Each post returned is billed, so this is also your cost cap per keyword or user',
		displayOptions: show('getWeiboPosts'),
	},
	{
		displayName: 'Options',
		name: 'weiboOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('getWeiboPosts'),
		options: [
			{
				displayName: 'Add Full Author Profile',
				name: 'includeUserProfile',
				type: 'boolean',
				default: false,
				description:
					'Whether to add following count, post count, gender, avatar and bio to each author (slower)',
			},
			{
				displayName: 'Only Posts Since',
				name: 'sinceDate',
				type: 'string',
				default: '',
				placeholder: '2026-10-01',
				description: 'Skip posts older than this date (YYYY-MM-DD or ISO 8601, Beijing time)',
			},
		],
	},
];

const bilibili: INodeProperties[] = [
	{
		displayName: 'Search Keywords',
		name: 'searchKeywords',
		type: 'string',
		default: '',
		placeholder: 'python 教程',
		description:
			'Keywords to search for videos (Chinese works best). Separate several values with commas or new lines.',
		displayOptions: show('getBilibiliVideos'),
	},
	{
		displayName: 'Video URLs or IDs',
		name: 'videoUrls',
		type: 'string',
		default: '',
		placeholder: 'BV1xx411c7mD',
		description:
			'Bilibili video links, BV IDs or av IDs. Returns full details for each. Separate several values with commas or new lines.',
		displayOptions: show('getBilibiliVideos'),
	},
	{
		displayName: 'Trending Videos',
		name: 'trendingCategory',
		type: 'options',
		default: 'none',
		description: 'Also return what is trending now, no keyword needed',
		displayOptions: show('getBilibiliVideos'),
		options: [
			{ name: 'Off', value: 'none' },
			{ name: 'Top 100 Today', value: 'top100' },
			{ name: 'Trending Now', value: 'popular' },
		],
	},
	{
		displayName: 'Max Videos Per Keyword or Trending List',
		name: 'maxItems',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1000 },
		default: 30,
		description: 'Each video returned is billed, so this is also your cost cap per keyword',
		displayOptions: show('getBilibiliVideos'),
	},
	{
		displayName: 'Options',
		name: 'bilibiliOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('getBilibiliVideos'),
		options: [
			{
				displayName: 'Bilibili SESSDATA Cookie',
				name: 'sessionCookie',
				type: 'string',
				typeOptions: { password: true },
				default: '',
				description:
					'Optional. Without login Bilibili serves only about 3 top comments per video. Use a throwaway account.',
			},
			{
				displayName: 'Comment Order',
				name: 'commentSort',
				type: 'options',
				default: 'hot',
				options: [
					{ name: 'Hottest First', value: 'hot' },
					{ name: 'Newest First', value: 'newest' },
				],
			},
			{
				displayName: 'Fetch Full Details for Search Results',
				name: 'enrichSearchResults',
				type: 'boolean',
				default: false,
				description:
					'Whether to fetch coins, shares, category and tags for each search result (2 extra requests per video)',
			},
			{
				displayName: 'Include Comments',
				name: 'includeComments',
				type: 'boolean',
				default: false,
				description: 'Whether to also scrape comments for every video returned',
			},
			{
				displayName: 'Include Danmaku',
				name: 'includeDanmaku',
				type: 'boolean',
				default: false,
				description: 'Whether to also scrape danmaku (bullet comments) for every video returned',
			},
			{
				displayName: 'Include Replies',
				name: 'includeReplies',
				type: 'boolean',
				default: false,
				description: 'Whether to also scrape replies under each comment',
			},
			{
				displayName: 'Max Comments Per Video',
				name: 'maxCommentsPerVideo',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5000 },
				default: 20,
			},
			{
				displayName: 'Max Danmaku Per Video',
				name: 'maxDanmakuPerVideo',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 50000 },
				default: 1000,
			},
			{
				displayName: 'Max Replies Per Comment',
				name: 'maxRepliesPerComment',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 500 },
				default: 10,
			},
			{
				displayName: 'Published After',
				name: 'publishedAfter',
				type: 'string',
				default: '',
				placeholder: '7 days',
				description:
					'Search results published on or after this: 2026-01-31, an ISO datetime, or an age such as 7 days',
			},
			{
				displayName: 'Published Before',
				name: 'publishedBefore',
				type: 'string',
				default: '',
				description: 'Search results published on or before this (same formats as Published After)',
			},
			{
				displayName: 'Search Order',
				name: 'searchOrder',
				type: 'options',
				default: 'totalrank',
				options: [
					{ name: 'Most Comments', value: 'scores' },
					{ name: 'Most Danmaku', value: 'dm' },
					{ name: 'Most Favorites', value: 'stow' },
					{ name: 'Most Views', value: 'click' },
					{ name: 'Newest', value: 'pubdate' },
					{ name: 'Relevance', value: 'totalrank' },
				],
			},
			{
				displayName: 'Video Length',
				name: 'durationFilter',
				type: 'options',
				default: 'any',
				options: [
					{ name: '10 to 30 Minutes', value: '10to30' },
					{ name: '30 to 60 Minutes', value: '30to60' },
					{ name: 'Any Length', value: 'any' },
					{ name: 'Over 60 Minutes', value: 'over60' },
					{ name: 'Under 10 Minutes', value: 'under10' },
				],
			},
		],
	},
];

const sitemap: INodeProperties[] = [
	{
		displayName: 'Websites',
		name: 'websites',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://aioseo.com, stripe.com',
		description:
			'Website URLs, bare domains or direct sitemap URLs. Separate several values with commas or new lines.',
		displayOptions: show('getSitemapUrls'),
	},
	{
		displayName: 'Max URLs Per Site',
		name: 'maxUrlsPerSite',
		type: 'number',
		typeOptions: { minValue: 1, maxValue: 1000000 },
		default: 100,
		description: 'Each URL returned is billed, so this is also your cost cap per site',
		displayOptions: show('getSitemapUrls'),
	},
	{
		displayName: 'Options',
		name: 'sitemapOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('getSitemapUrls'),
		options: [
			{
				displayName: 'Check HTTP Status',
				name: 'checkStatus',
				type: 'boolean',
				default: false,
				description:
					'Whether to send one request per URL and add status, final URL and errors, to find 404s and redirects (slower)',
			},
			{
				displayName: 'Exclude URLs Matching',
				name: 'excludeUrlPatterns',
				type: 'string',
				default: '',
				placeholder: '\\.pdf$',
				description:
					'Regular expressions; a URL matching any of them is dropped. One pattern per line.',
			},
			{
				displayName: 'Only Include URLs Matching',
				name: 'includeUrlPatterns',
				type: 'string',
				default: '',
				placeholder: '/blog/',
				description:
					'Regular expressions; a URL is kept only if it matches one. One pattern per line.',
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
	...hotels,
	...weibo,
	...bilibili,
	...sitemap,
	...runSettings,
];
