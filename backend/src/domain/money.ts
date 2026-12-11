import { Prisma } from '@prisma/client';

/** Multiplies in decimal arithmetic: 33.33 x 3 must be exactly 99.99, never 99.99000000000001. */
export function multiplyPrice(unitPrice: number, quantity: number): number {
  return new Prisma.Decimal(unitPrice).mul(quantity).toDecimalPlaces(2).toNumber();
}
