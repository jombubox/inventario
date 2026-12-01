import {
  and,
  asc,
  count,
  desc,
  eq,
  isNull,
  ne,
  sql,
  type SQL,
} from "drizzle-orm";

import type { Database } from "@/db/connection";
import {
  brands,
  componentTypes,
  inventoryItems,
  productCompatibilities,
  productImages,
  productSerialNumbers,
  products,
} from "@/db/schema";
import { imageOptimization } from "@/features/images/domain/image-variants";
import { productPhoto } from "@/features/images/server/photo-urls";
import { productSearchCondition } from "./product-search";
import type { ProductListQuery } from "@/validators/admin-query";

export async function listProductCatalogOptions(db: Database) {
  const [brandRows, componentTypeRows] = await Promise.all([
    db
      .select({ id: brands.id, name: brands.name, code: brands.code, slug: brands.slug })
      .from(brands)
      .where(eq(brands.active, true))
      .orderBy(asc(brands.name)),
    db
      .select({
        id: componentTypes.id,
        name: componentTypes.name,
        code: componentTypes.code,
        slug: componentTypes.slug,
      })
      .from(componentTypes)
      .where(eq(componentTypes.active, true))
      .orderBy(asc(componentTypes.name)),
  ]);

  return { brands: brandRows, componentTypes: componentTypeRows };
}

export async function listAdminProducts(db: Database, query: ProductListQuery) {
  const stockSummary = db
    .select({
      productId: inventoryItems.productId,
      physicalStock: sql<number>`coalesce(sum(case when ${inventoryItems.status} in ('AVAILABLE', 'RESERVED', 'DAMAGED') then ${inventoryItems.quantity} else 0 end), 0)::int`.as(
        "physical_stock",
      ),
      availableStock: sql<number>`coalesce(sum(case when ${inventoryItems.status} = 'AVAILABLE' then ${inventoryItems.quantity} else 0 end), 0)::int`.as(
        "available_stock",
      ),
      unlocatedItems: sql<number>`count(*) filter (where ${inventoryItems.locationId} is null)::int`.as(
        "unlocated_items",
      ),
    })
    .from(inventoryItems)
    .groupBy(inventoryItems.productId)
    .as("stock_summary");

  const conditions: SQL[] = [isNull(products.deletedAt), ne(products.status, "ARCHIVED")];
  if (query.q) conditions.push(productSearchCondition(query.q));
  if (query.brand) conditions.push(eq(brands.slug, query.brand));
  if (query.type) conditions.push(eq(componentTypes.slug, query.type));
  if (query.status) conditions.push(eq(products.status, query.status));
  if (query.public !== undefined) conditions.push(eq(products.isPublic, query.public));
  if (query.stock === "in-stock") {
    conditions.push(sql`coalesce(${stockSummary.physicalStock}, 0) > 0`);
  } else if (query.stock === "out-of-stock") {
    conditions.push(sql`coalesce(${stockSummary.physicalStock}, 0) = 0`);
  } else if (query.stock === "unlocated") {
    conditions.push(sql`coalesce(${stockSummary.unlocatedItems}, 0) > 0`);
  }

  const where = and(...conditions);
  const sortColumns = {
    updatedAt: products.updatedAt,
    title: products.title,
    sku: products.sku,
    createdAt: products.createdAt,
  } as const;
  const orderBy = query.direction === "asc" ? asc(sortColumns[query.sort]) : desc(sortColumns[query.sort]);
  const offset = (query.page - 1) * query.pageSize;

  const baseQuery = db
    .select({
      id: products.id,
      sku: products.sku,
      title: products.title,
      slug: products.slug,
      salePrice: products.salePrice,
      currency: products.currency,
      createdAt: products.createdAt,
      brand: brands.name,
      componentType: componentTypes.name,
      partNumber: products.partNumber,
      status: products.status,
      isPublic: products.isPublic,
      updatedAt: products.updatedAt,
      physicalStock: sql<number>`coalesce(${stockSummary.physicalStock}, 0)::int`,
      availableStock: sql<number>`coalesce(${stockSummary.availableStock}, 0)::int`,
      image: sql<{ storageKey: string; metadata: Record<string, unknown> | null } | null>`(
        select json_build_object('storageKey', pi.storage_key, 'metadata', pi.metadata)
        from ${productImages} pi
        where pi.product_id = ${products.id}
          and pi.storage_key is not null
          and pi.metadata->>'deletionPending' is distinct from 'true'
        order by pi.is_primary desc, pi.sort_order asc, pi.created_at asc
        limit 1
      )`,
      compatibilityCount: sql<number>`(select count(*)::int from ${productCompatibilities} pc where pc.product_id = ${products.id})`,
    })
    .from(products)
    .innerJoin(brands, eq(products.brandId, brands.id))
    .innerJoin(componentTypes, eq(products.componentTypeId, componentTypes.id))
    .leftJoin(stockSummary, eq(products.id, stockSummary.productId));

  const [rows, totalResult] = await Promise.all([
    baseQuery.where(where).orderBy(orderBy, asc(products.id)).limit(query.pageSize).offset(offset),
    db
      .select({ value: count() })
      .from(products)
      .innerJoin(brands, eq(products.brandId, brands.id))
      .innerJoin(componentTypes, eq(products.componentTypeId, componentTypes.id))
      .leftJoin(stockSummary, eq(products.id, stockSummary.productId))
      .where(where),
  ]);

  const total = totalResult[0]?.value ?? 0;
  return { rows: rows.map(({ image, ...row }) => {
    const photo = image && productPhoto(image.storageKey, row.title, image.metadata);
    return { ...row, primaryImage: photo?.thumbnail ?? photo?.url ?? null };
  }), total, pageCount: Math.max(1, Math.ceil(total / query.pageSize)) };
}

/** Lightweight review data, fetched once when a row's gallery or compatibility is opened. */
export async function getAdminProductReview(db: Database, productId: string) {
  const product = await db.query.products.findFirst({
    columns: { id: true, title: true },
    where: and(eq(products.id, productId), isNull(products.deletedAt)),
  });
  if (!product) return null;
  const [images, compatibilities, availability] = await Promise.all([
    db.select({ storageKey: productImages.storageKey, alt: productImages.alt, metadata: productImages.metadata })
      .from(productImages).where(eq(productImages.productId, productId))
      .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder), asc(productImages.createdAt)),
    db.select({ brand: brands.name, model: productCompatibilities.model })
      .from(productCompatibilities).innerJoin(brands, eq(productCompatibilities.brandId, brands.id))
      .where(eq(productCompatibilities.productId, productId))
      .orderBy(asc(brands.name), asc(productCompatibilities.model)),
    db.select({ quantity: sql<number>`coalesce(sum(${inventoryItems.quantity}), 0)::int` })
      .from(inventoryItems).where(and(eq(inventoryItems.productId, productId), eq(inventoryItems.status, "AVAILABLE"))),
  ]);
  return { availableStock: availability[0]?.quantity ?? 0, images: images.flatMap((image) => image.storageKey ? productPhoto(image.storageKey, image.alt || product.title, image.metadata) ?? [] : []), compatibilities };
}

export async function getAdminProductDetail(db: Database, productId: string) {
  const product = await db.query.products.findFirst({
    where: eq(products.id, productId),
    with: {
      brand: true,
      componentType: true,
      compatibilities: { with: { brand: true } },
      serialNumbers: {
        orderBy: [asc(productSerialNumbers.kind), asc(productSerialNumbers.sortOrder)],
      },
      inventoryItems: { with: { location: true } },
      images: true,
    },
  });

  if (!product) return null;
  const physicalStock = product.inventoryItems
    .filter((item) => ["AVAILABLE", "RESERVED", "DAMAGED"].includes(item.status))
    .reduce((sum, item) => sum + item.quantity, 0);
  const availableStock = product.inventoryItems
    .filter((item) => item.status === "AVAILABLE")
    .reduce((sum, item) => sum + item.quantity, 0);

  return {
    ...product,
    images: product.images.map((image) => {
      const photo = image.storageKey && productPhoto(image.storageKey, image.alt || product.title, image.metadata);
      return {
        ...image,
        url: photo ? photo.url : null,
        thumbnail: photo ? photo.thumbnail : undefined,
        optimizationPending: Boolean(photo && !imageOptimization(image.metadata?.imageOptimization)),
      };
    }),
    summary: {
      physicalStock,
      availableStock,
      inventoryItemCount: product.inventoryItems.length,
      locationCount: new Set(
        product.inventoryItems.map((item) => item.locationId).filter(Boolean),
      ).size,
    },
  };
}
