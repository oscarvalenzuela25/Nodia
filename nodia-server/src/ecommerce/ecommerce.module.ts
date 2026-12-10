import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { EcommerceController } from './ecommerce.controller.js';
import { EcommerceService } from './ecommerce.service.js';
import { EcommerceStore } from './entities/ecommerce-store.entity.js';
import { ReadEcommerceStoreUseCase } from './use-case/read-ecommerce-store.use-case.js';

@Module({
  imports: [AuthorizationModule, TypeOrmModule.forFeature([EcommerceStore])],
  controllers: [EcommerceController],
  providers: [EcommerceService, ReadEcommerceStoreUseCase],
})
export class EcommerceModule {}
