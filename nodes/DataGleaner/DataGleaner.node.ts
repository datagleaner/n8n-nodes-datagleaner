import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	sleep,
	type JsonObject,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';
import { RETIRED_OPERATIONS, operationOptions, operationProperties } from './operations';
import {
	buildInput,
	buildStartRequest,
	errorHint,
	errorTitle,
	incompleteReason,
	runOperation,
	simplifyRow,
	type Connection,
} from './request';

export class DataGleaner implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Data Gleaner',
		name: 'dataGleaner',
		icon: {
			light: 'file:../../icons/datagleaner.svg',
			dark: 'file:../../icons/datagleaner.dark.svg',
		},
		group: ['input'],
		version: [1, 1.1],
		defaultVersion: 1.1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Get website contact details, company websites and team members with Data Gleaner Actors on Apify',
		defaults: {
			name: 'Data Gleaner',
		},
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'dataGleanerApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: operationOptions,
				default: 'getContactDetails',
			},
			...operationProperties,
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;
				if (Object.prototype.hasOwnProperty.call(RETIRED_OPERATIONS, operation)) {
					throw new NodeOperationError(this.getNode(), RETIRED_OPERATIONS[operation], {
						itemIndex: i,
					});
				}
				const settings = this.getNodeParameter('runSettings', i, {}) as IDataObject;

				let extraInput: IDataObject = {};
				const extra = settings.extraInput;
				if (typeof extra === 'string' && extra.trim() !== '') {
					try {
						extraInput = JSON.parse(extra) as IDataObject;
					} catch {
						throw new NodeOperationError(this.getNode(), "'Extra Input (JSON)' is not valid JSON", {
							itemIndex: i,
							description: "Correct or empty the 'Extra Input (JSON)' field under 'Run Settings'",
						});
					}
				} else if (extra && typeof extra === 'object') {
					extraInput = extra as IDataObject;
				}

				let input: IDataObject;
				try {
					input = buildInput(
						operation,
						(name) => this.getNodeParameter(name, i, undefined),
						extraInput,
					);
				} catch (error) {
					throw new NodeOperationError(this.getNode(), (error as Error).message, {
						itemIndex: i,
					});
				}

				const connection: Connection = {
					send: async (request) =>
						await this.helpers.httpRequestWithAuthentication.call(this, 'dataGleanerApi', request),
					pause: sleep,
					fail: (error, advice) => {
						const wrapped = new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
						const title = advice ? undefined : errorTitle(error);
						const hint = advice ?? errorHint(error);
						if (title) wrapped.message = title;
						if (hint) wrapped.description = [wrapped.description, hint].filter(Boolean).join(' ');
						wrapped.context.itemIndex = i;
						return wrapped;
					},
				};
				const { rows, run } = await runOperation(
					connection,
					buildStartRequest(
						operation,
						input,
						(settings.timeout as number) ?? 3600,
						(settings.memory as number) ?? 1024,
						Number(settings.maxChargeUsd) || undefined,
					),
				);
				const reason = incompleteReason(run);
				if (reason && (rows.length === 0 || settings.failOnIncomplete === true)) {
					throw new NodeOperationError(this.getNode(), reason, { itemIndex: i });
				}
				if (reason) this.logger.warn(reason);

				const simplify =
					this.getNode().typeVersion >= 1.1 &&
					(this.getNodeParameter('simplify', i, true) as boolean);
				for (const row of rows) {
					returnData.push({
						json: simplify ? simplifyRow(operation, row) : row,
						pairedItem: { item: i },
					});
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: [(error as Error).message, (error as NodeApiError).description]
								.filter(Boolean)
								.join(' '),
						},
						pairedItem: { item: i },
					});
					continue;
				}
				if (error instanceof NodeOperationError) {
					throw new NodeOperationError(this.getNode(), error, { itemIndex: i });
				}
				throw new NodeApiError(this.getNode(), error as JsonObject, { itemIndex: i });
			}
		}

		return [returnData];
	}
}
