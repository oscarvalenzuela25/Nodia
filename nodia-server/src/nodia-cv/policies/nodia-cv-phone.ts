import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function cvInternationalPhone(value: string | undefined): string | undefined {
  const international = value?.trim();
  if (!international || !/^\+[1-9][\d().\p{Zs}-]{6,59}$/u.test(international)) return undefined;
  const phone = parsePhoneNumberFromString(international, { extract: false });
  return phone?.isValid() ? phone.number : undefined;
}
