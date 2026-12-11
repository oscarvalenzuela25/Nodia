import { HttpException } from '@nestjs/common';

export function ecommerceError(
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
) {
  return new HttpException(
    { code, error: code, message: `business:ecommerce.${message}`, ...(fields && { fields }) },
    status,
  );
}
