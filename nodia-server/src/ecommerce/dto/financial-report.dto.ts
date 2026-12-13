import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsIn, IsISO8601, Matches } from 'class-validator';
import { ReadEcommerceStoreQueryDto } from './ecommerce-store.dto.js';

export const financialAxes = ['ordersCreated', 'paymentsOccurred', 'settlementsPosted'] as const;
const instant = Matches(/^[1-9]\d{3}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/);

export class FinancialReportQueryDto extends ReadEcommerceStoreQueryDto {
  @ApiProperty({ format: 'date-time', description: 'Inclusive instant with explicit UTC offset' })
  @instant @IsISO8601({ strict: true, strictSeparator: true }) from: string;

  @ApiProperty({ format: 'date-time', description: 'Exclusive instant with explicit UTC offset' })
  @instant @IsISO8601({ strict: true, strictSeparator: true }) to: string;

  @ApiProperty({ enum: financialAxes }) @IsIn(financialAxes) axis: typeof financialAxes[number];
  @ApiProperty({ enum: ['CLP'] }) @Equals('CLP') currency: 'CLP';
}

class FinancialMetricDto {
  @ApiProperty({ minimum: 0 }) count: number;
  @ApiProperty({ type: String, nullable: true, description: 'Integer minor units. Null if evidence is incomplete.' })
  amount: string | null;
}

export class FinancialSummaryDto {
  @ApiProperty({ format: 'date-time' }) from: string;
  @ApiProperty({ format: 'date-time' }) to: string;
  @ApiProperty({ format: 'date-time' }) asOf: string;
  @ApiProperty({ type: String, nullable: true }) timeZone: string | null;
  @ApiProperty({ enum: financialAxes }) axis: typeof financialAxes[number];
  @ApiProperty({ enum: ['CLP'] }) currency: 'CLP';

  @ApiProperty() orders: FinancialMetricDto;
  @ApiProperty() captures: FinancialMetricDto;
  @ApiProperty() refunds: FinancialMetricDto;
  @ApiProperty() pendingPayments: FinancialMetricDto;
  @ApiProperty() pendingRefunds: FinancialMetricDto;
  @ApiProperty() settlements: FinancialMetricDto;
  @ApiProperty() settlementCaptures: FinancialMetricDto;
  @ApiProperty() settlementRefunds: FinancialMetricDto;
  @ApiProperty() reversals: FinancialMetricDto;
  @ApiProperty() adjustments: FinancialMetricDto;
  @ApiProperty() fees: FinancialMetricDto;
  @ApiProperty() withholdings: FinancialMetricDto;
  @ApiProperty() net: FinancialMetricDto;
  @ApiProperty() payouts: FinancialMetricDto;
}
