import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type JsonObject,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';
import { RETIRED_OPERATIONS, operationOptions, operationProperties } from './operations';
import { buildInput, buildRequest } from './request';

export class DataGleaner implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Data Gleaner',
		name: 'dataGleaner',
		icon: {
			light: 'file:../../icons/datagleaner.svg',
			dark: 'file:../../icons/datagleaner.dark.svg',
		},
		group: ['input'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Get website contact details, company websites and team members with Data Gleaner Apify Actors',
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
						throw new NodeOperationError(this.getNode(), 'Extra Input is not valid JSON', {
							itemIndex: i,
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

				const request = buildRequest(
					operation,
					input,
					(settings.timeout as number) ?? 300,
					(settings.memory as number) ?? 1024,
					Number(settings.maxChargeUsd) || undefined,
				);
				const response = (await this.helpers.httpRequestWithAuthentication.call(
					this,
					'dataGleanerApi',
					request,
				)) as IDataObject[] | IDataObject;

				const results = Array.isArray(response) ? response : [response];
				for (const result of results) {
					returnData.push({ json: result, pairedItem: { item: i } });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: { error: (error as Error).message },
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
