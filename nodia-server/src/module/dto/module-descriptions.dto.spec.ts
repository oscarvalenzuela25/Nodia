import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { CreateModuleDto } from './create-module.dto.js';
import { UpdateModuleDto } from './update-module.dto.js';

const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});
const moduleFields = { key: 'actions', module_group_id: '1', link: '/actions' };

describe('module descriptions in the translations payload', () => {
  it('accepts a description in both languages when creating a module', async () => {
    const translates = [
      { key: 'key', es: 'Acciones', en: 'Actions' },
      { key: 'description', es: 'Gestiona permisos', en: 'Manage permissions' },
    ];

    await expect(
      pipe.transform(
        { ...moduleFields, translates },
        { type: 'body', metatype: CreateModuleDto },
      ),
    ).resolves.toMatchObject({ translates });
  });

  it.each([
    [{ key: 'description', es: '', en: 'Manage permissions' }],
    [{ key: 'description', es: 'Gestiona permisos', en: '' }],
    [{ key: 'description', es: '', en: '' }],
  ])('accepts a blank description locale on update: %j', async (description) => {
    const translates = [description];

    await expect(
      pipe.transform({ translates }, { type: 'body', metatype: UpdateModuleDto }),
    ).resolves.toMatchObject({ translates });
  });

  it.each([
    { key: 'key', es: '', en: 'Actions' },
    { key: 'comment', es: 'Acciones', en: '' },
    { key: '', es: 'Acciones', en: 'Actions' },
    { key: 'description', es: 1, en: 'Actions' },
    { key: 'description', es: 'Acciones', en: null },
    { key: 'description', es: 'Acciones' },
  ])('rejects invalid or required empty translations: %j', async (translation) => {
    await expect(
      pipe.transform(
        { translates: [translation] },
        { type: 'body', metatype: UpdateModuleDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
