const productUpdateRequests = [
  /^(?:desactiv(?:a|ar)|activ(?:a|ar)|actualiz(?:a|ar)|edit(?:a|ar)|modific(?:a|ar)) (?:el |un )?producto \S/i,
  /^(?:prepara|propone|propon) (?:la )?(?:desactivacion|activacion|actualizacion|edicion|modificacion) de(?:l)? (?:un )?producto \S/i,
  /^(?:cambia|cambiar) (?:el nombre|el precio|la descripcion) de(?:l)? (?:un )?producto \S/i,
  /^(?:deactivate|activate|disable|enable|update|edit) (?:the |a )?product \S/i,
];

/** Routes an explicit proposal purpose. The gateway still authorizes its resource and fields. */
export function isProductUpdateProposalIntent(text: string): boolean {
  if (text.length > 512 || /[\r\n]/.test(text)) return false;
  const request = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .trim()
    .replace(/[ \t]+/g, ' ')
    .replace(/^(?:¿)?(?:por favor,? |please )?/i, '')
    .replace(/^(?:preparame|prepara|proponme|propon) (?:una|la) propuesta para /i, '')
    .replace(/^prepare (?:a|the) proposal to /i, '');
  return productUpdateRequests.some((pattern) => pattern.test(request));
}
