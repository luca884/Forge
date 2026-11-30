/**
 * La búsqueda del producto por el código del envase: el catálogo local primero y, solo si no está,
 * una consulta al proveedor. Nunca escribe nada: lo que vuelve se precarga y se guarda con "Guardar".
 */
import { TestBed } from '@angular/core/testing';
import type { Food } from '../food.entity';
import { FoodRepository } from '../food.repository';
import {
  PRODUCT_LOOKUP_KIND,
  PRODUCT_SOURCE_KIND,
  ProductLookupSource,
  type ProductDraft,
} from '../product-lookup';
import { LookupFoodByBarcodeUseCase } from './lookup-food-by-barcode.use-case';

const GTIN = '7790895000782';

const food = (change: Partial<Food> = {}): Food => ({
  id: 'f1',
  name: 'Galletitas de agua',
  nameKey: 'galletitas de agua',
  kcalPer100g: 420,
  proteinPer100g: 9.5,
  carbsPer100g: 72,
  fatPer100g: 12,
  gtin: GTIN,
  servingGrams: 30,
  servingLabel: '2 galletitas',
  updatedAt: 5,
  ...change,
});

const draft: ProductDraft = {
  name: 'Galletitas de agua',
  brands: 'Marca',
  kcalPer100g: 420,
  proteinPer100g: 9.5,
  carbsPer100g: 72,
  fatPer100g: 12,
  servingGrams: 30,
  servingLabel: '2 galletitas',
};

describe('LookupFoodByBarcodeUseCase', () => {
  const foods = { save: jest.fn(), get: jest.fn(), findByNameKey: jest.fn(), findByGtin: jest.fn(), list: jest.fn(), delete: jest.fn() };
  const source = { findByGtin: jest.fn() };

  beforeEach(() => {
    for (const fn of Object.values(foods)) fn.mockReset().mockResolvedValue(undefined);
    foods.findByGtin.mockResolvedValue(null);
    source.findByGtin.mockReset();
    TestBed.configureTestingModule({
      providers: [
        LookupFoodByBarcodeUseCase,
        { provide: FoodRepository, useValue: foods },
        { provide: ProductLookupSource, useValue: source },
      ],
    });
  });

  const lookup = (code: string) => TestBed.inject(LookupFoodByBarcodeUseCase).execute(code);

  it('returns the stored food and never asks the provider when the catalog has the code', async () => {
    foods.findByGtin.mockResolvedValue(food());

    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.LOCAL, gtin: GTIN, food: food() });
    expect(foods.findByGtin).toHaveBeenCalledWith(GTIN);
    expect(source.findByGtin).not.toHaveBeenCalled();
  });

  it('returns the stored food as it is, with the user correction, instead of what the provider says', async () => {
    foods.findByGtin.mockResolvedValue(food({ kcalPer100g: 430, proteinPer100g: 6.5, fatPer100g: 20.5 }));
    source.findByGtin.mockResolvedValue({ kind: PRODUCT_SOURCE_KIND.FOUND, draft });

    const result = await lookup(GTIN);

    expect(result).toEqual({
      kind: PRODUCT_LOOKUP_KIND.LOCAL,
      gtin: GTIN,
      food: food({ kcalPer100g: 430, proteinPer100g: 6.5, fatPer100g: 20.5 }),
    });
    expect(source.findByGtin).not.toHaveBeenCalled();
  });

  it('asks the provider only on a local miss and returns the editable draft with the code', async () => {
    source.findByGtin.mockResolvedValue({ kind: PRODUCT_SOURCE_KIND.FOUND, draft });

    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: GTIN, draft });
    expect(foods.findByGtin).toHaveBeenCalledWith(GTIN);
    expect(source.findByGtin).toHaveBeenCalledWith(GTIN);
  });

  it('normalizes the spaces and dashes of the written code before looking it up', async () => {
    source.findByGtin.mockResolvedValue({ kind: PRODUCT_SOURCE_KIND.FOUND, draft });

    await lookup(' 7790-8950 00782 ');

    expect(foods.findByGtin).toHaveBeenCalledWith(GTIN);
    expect(source.findByGtin).toHaveBeenCalledWith(GTIN);
  });

  it('keeps a real zero from the provider instead of dropping it', async () => {
    source.findByGtin.mockResolvedValue({ kind: PRODUCT_SOURCE_KIND.FOUND, draft: { name: 'Agua', fatPer100g: 0 } });

    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.REMOTE, gtin: GTIN, draft: { name: 'Agua', fatPer100g: 0 } });
  });

  it.each(['7790895000783', '12345', '7790895O00782', '', '   '])(
    'rejects the invalid code %p without touching the catalog or the provider',
    async (code) => {
      expect(await lookup(code)).toEqual({ kind: PRODUCT_LOOKUP_KIND.INVALID_CODE });
      expect(foods.findByGtin).not.toHaveBeenCalled();
      expect(source.findByGtin).not.toHaveBeenCalled();
    },
  );

  it('tells a miss, a network failure and a provider failure apart', async () => {
    source.findByGtin.mockResolvedValueOnce({ kind: PRODUCT_SOURCE_KIND.NOT_FOUND });
    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.NOT_FOUND });

    source.findByGtin.mockResolvedValueOnce({ kind: PRODUCT_SOURCE_KIND.NETWORK });
    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.NETWORK });

    source.findByGtin.mockResolvedValueOnce({ kind: PRODUCT_SOURCE_KIND.PROVIDER });
    expect(await lookup(GTIN)).toEqual({ kind: PRODUCT_LOOKUP_KIND.PROVIDER });
  });

  it('never writes to the catalog: the imported product is only a draft', async () => {
    source.findByGtin.mockResolvedValue({ kind: PRODUCT_SOURCE_KIND.FOUND, draft });

    await lookup(GTIN);

    expect(foods.save).not.toHaveBeenCalled();
    expect(foods.get).not.toHaveBeenCalled();
    expect(foods.findByNameKey).not.toHaveBeenCalled();
    expect(foods.list).not.toHaveBeenCalled();
    expect(foods.delete).not.toHaveBeenCalled();
  });
});
