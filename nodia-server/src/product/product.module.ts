import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './entities/product.entity.js';
import { ProductLog } from './entities/product-log.entity.js';
import { ProductService } from './product.service.js';
import { ProductController } from './product.controller.js';
import { ProductDetailController } from './product-detail.controller.js';
import { ProductLogController } from './product-log.controller.js';

// Product Use Cases
import { GetAllProductsUseCase } from './use-case/get-all-products.use-case.js';
import { GetProductByIdUseCase } from './use-case/get-product-by-id.use-case.js';
import { GetProductDetailUseCase } from './use-case/get-product-detail.use-case.js';
import { MutateProductDetailUseCase } from './use-case/mutate-product-detail.use-case.js';
import { CreateProductUseCase } from './use-case/create-product.use-case.js';
import { CreateBulkProductsUseCase } from './use-case/create-bulk-products.use-case.js';
import { UpdateProductUseCase } from './use-case/update-product.use-case.js';
import { UpdateBulkProductsUseCase } from './use-case/update-bulk-products.use-case.js';
import { ExportProductsCsvUseCase } from './use-case/export-products-csv.use-case.js';

// ProductLog Use Cases
import { GetAllProductLogsUseCase } from './use-case/get-all-product-logs.use-case.js';
import { GetProductLogByIdUseCase } from './use-case/get-product-log-by-id.use-case.js';
import { CreateProductLogUseCase } from './use-case/create-product-log.use-case.js';
import { CreateBulkProductLogsUseCase } from './use-case/create-bulk-product-logs.use-case.js';
import { UpdateProductLogUseCase } from './use-case/update-product-log.use-case.js';
import { UpdateBulkProductLogsUseCase } from './use-case/update-bulk-product-logs.use-case.js';
import { QueryProductLogsUseCase } from './use-case/query-product-logs.use-case.js';
import { GetProductByBarcodeUseCase } from './use-case/get-product-by-barcode.use-case.js';
import { GetProductAvailabilityUseCase } from './use-case/get-product-availability.use-case.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { StorageModule } from '../common/storage/storage.module.js';

@Module({
  imports: [AuthorizationModule, StorageModule, TypeOrmModule.forFeature([Product, ProductLog])],
  controllers: [ProductController, ProductDetailController, ProductLogController],
  providers: [
    ProductService,
    GetProductByBarcodeUseCase,
    GetProductAvailabilityUseCase,
    // Products
    GetAllProductsUseCase,
    GetProductByIdUseCase,
    GetProductDetailUseCase,
    MutateProductDetailUseCase,
    CreateProductUseCase,
    CreateBulkProductsUseCase,
    UpdateProductUseCase,
    UpdateBulkProductsUseCase,
    ExportProductsCsvUseCase,
    // ProductLogs
    GetAllProductLogsUseCase,
    GetProductLogByIdUseCase,
    CreateProductLogUseCase,
    CreateBulkProductLogsUseCase,
    UpdateProductLogUseCase,
    UpdateBulkProductLogsUseCase,
    QueryProductLogsUseCase,
  ],
  exports: [
    ProductService,
    GetProductByBarcodeUseCase,
    GetProductAvailabilityUseCase,
    GetAllProductsUseCase,
    GetProductByIdUseCase,
    CreateProductUseCase,
    CreateBulkProductsUseCase,
    UpdateProductUseCase,
    UpdateBulkProductsUseCase,
    ExportProductsCsvUseCase,
    GetAllProductLogsUseCase,
    GetProductLogByIdUseCase,
    CreateProductLogUseCase,
    CreateBulkProductLogsUseCase,
    UpdateProductLogUseCase,
    UpdateBulkProductLogsUseCase,
    QueryProductLogsUseCase,
  ],
})
export class ProductModule {}
