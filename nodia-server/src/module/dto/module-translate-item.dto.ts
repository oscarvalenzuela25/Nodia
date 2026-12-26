import { ValidateIf } from 'class-validator';
import { TranslateItemDto } from '../../translation/dto/translate-item.dto.js';

// A stored empty value lets an administrator clear a description locale.
export class ModuleTranslateItemDto extends TranslateItemDto {
  @ValidateIf((item: TranslateItemDto) =>
    item.key !== 'description' || item.es !== '',
  )
  declare es: string;

  @ValidateIf((item: TranslateItemDto) =>
    item.key !== 'description' || item.en !== '',
  )
  declare en: string;
}
