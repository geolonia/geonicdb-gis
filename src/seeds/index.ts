import statusMixin from './_status.json';
import aed from './aed.json';
import poi from './point-of-interest.json';
import shelter from './evacuation-shelter.json';
import hazard from './hazard-zone.json';
import type { CreateDataModelInput, PropertyDetail } from '@/data-models/types';

type RawSeed = Omit<CreateDataModelInput, 'propertyDetails'> & {
  propertyDetails: Record<string, PropertyDetail>;
};

const STATUS_MIXIN = statusMixin as Record<string, PropertyDetail>;

const SEED_RAW: RawSeed[] = [aed, poi, shelter, hazard] as unknown as RawSeed[];

/** _status.json の共通属性を各 seed の propertyDetails にマージしたものを返す */
export const SEED_DATA_MODELS: CreateDataModelInput[] = SEED_RAW.map((s) => ({
  ...s,
  propertyDetails: {
    ...STATUS_MIXIN,
    ...s.propertyDetails,
  },
}));

export const SEED_STATUS_MIXIN = STATUS_MIXIN;
