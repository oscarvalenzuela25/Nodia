import {
  ConflictException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DataSource, QueryFailedError, type EntityManager } from 'typeorm';
import {
  currentActor,
  type ActorReference,
} from '../../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import type { UpdateProductDetailDto } from '../dto/update-product-detail.dto.js';
import { assertProductDetailAccess } from '../product-detail-authority.js';
import {
  normalizeProductDetailCommand,
  productDetailRequestKey,
} from '../product-detail-command.js';
import { ProductService } from '../product.service.js';

type ReceiptResult = {
  product_id: string;
  version: number;
  publication_version: number;
};
type ReceiptRow = ReceiptResult & { request_hash: string };
type ReceiptIdentity = {
  businessId: string;
  productId: string;
  actorId: string;
  requestKey: string;
};

function committedReceipt(requestKey: string, product: ReceiptResult) {
  return {
    request_key: requestKey,
    status: 'committed' as const,
    result: {
      product_id: product.product_id,
      version: product.version,
      publication_version: product.publication_version,
    },
  };
}

@Injectable()
export class MutateProductDetailUseCase {
  constructor(
    private readonly source: DataSource,
    private readonly modules: CheckModuleAccessUseCase,
    private readonly products: ProductService,
  ) {}

  async execute(
    businessId: string,
    productId: string,
    dto: UpdateProductDetailDto,
    actor: ActorReference,
  ) {
    const { requestKey, update, imageIds, hash } =
      normalizeProductDetailCommand(dto);
    businessId = businessId.toLowerCase();
    const identity = {
      businessId,
      productId,
      actorId: actor.userId,
      requestKey,
    };
    try {
      return await this.source.transaction(
        'READ COMMITTED',
        async (manager) => {
          await assertProductDetailAccess(
            manager,
            this.modules,
            actor,
            businessId,
            productId,
            true,
          );
          // Retrying the exact identity waits for an in-progress commit. Recovery
          // remains read-only, so absence there means an unconfirmed outcome.
          await manager.query(
            'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
            [
              `product-detail:${businessId}:${productId}:${actor.userId}:${requestKey}`,
            ],
          );
          const existing = await this.findReceipt(manager, identity);
          if (existing) {
            if (existing.request_hash !== hash)
              throw new ConflictException(
                'product:detail_request_key_conflict',
              );
            await currentActor(manager, actor);
            return committedReceipt(requestKey, existing);
          }

          const product = await this.products.updateProductDetail({
            businessId,
            productId,
            update,
            imageIds,
            manager,
            actor,
          });
          await currentActor(manager, actor);
          await manager.query(
            `INSERT INTO product_detail_mutation_requests
            (business_id,product_id,actor_id,request_key,request_hash,version,publication_version)
            VALUES($1,$2,$3,$4,$5,$6,$7)`,
            [
              businessId,
              productId,
              actor.userId,
              requestKey,
              hash,
              product.version,
              product.publication_version,
            ],
          );
          return committedReceipt(requestKey, {
            product_id: product.id,
            version: product.version,
            publication_version: product.publication_version,
          });
        },
      );
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        ['55P03', '57014', '40001', '40P01'].includes(error.driverError.code)
      )
        throw new ServiceUnavailableException('product:detail_busy');
      throw error;
    }
  }

  async recover(
    businessId: string,
    productId: string,
    intentId: string,
    actor: ActorReference,
  ) {
    const requestKey = productDetailRequestKey(intentId);
    const identity = {
      businessId,
      productId,
      actorId: actor.userId,
      requestKey,
    };
    return this.source.transaction('REPEATABLE READ', async (manager) => {
      await assertProductDetailAccess(
        manager,
        this.modules,
        actor,
        businessId,
        productId,
      );
      const receipt = await this.findReceipt(manager, identity);
      return receipt
        ? committedReceipt(requestKey, receipt)
        : { request_key: requestKey, status: 'unconfirmed' as const };
    });
  }

  private async findReceipt(manager: EntityManager, identity: ReceiptIdentity) {
    const { businessId, productId, actorId, requestKey } = identity;
    const [entry]: ReceiptRow[] = await manager.query(
      `SELECT receipt.product_id::text,receipt.request_hash,receipt.version,receipt.publication_version
        FROM product_detail_mutation_requests receipt
        JOIN products product ON product.id=receipt.product_id AND product.business_id=receipt.business_id
        WHERE receipt.business_id=$1 AND receipt.product_id=$2 AND receipt.actor_id=$3 AND receipt.request_key=$4`,
      [businessId, productId, actorId, requestKey],
    );
    return entry;
  }
}
